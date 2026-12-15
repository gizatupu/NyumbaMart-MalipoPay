import { readFileSync } from 'node:fs';

// Household catalogue seeded from Jumia.co.ke household listings.
// Prices are indicative snapshots in Kenyan shillings; each item links back to
// its Jumia search listing so staff can re-check the live price.
const jumia = (q) => `https://www.jumia.co.ke/catalog/?q=${encodeURIComponent(q)}`;

export const categories = [
  { id: 'kitchen', name: 'Kitchen Appliances', art: 'kettle' },
  { id: 'cookware', name: 'Cookware & Dining', art: 'pot' },
  { id: 'cleaning', name: 'Cleaning', art: 'spray' },
  { id: 'laundry', name: 'Laundry', art: 'basket' },
  { id: 'bedding', name: 'Bedding & Bath', art: 'bedding' },
  { id: 'storage', name: 'Storage & Home', art: 'box' },
  { id: 'phones', name: 'Phones & Tablets', art: 'phone' },
  { id: 'tv-audio', name: 'TV & Audio', art: 'tv' },
  { id: 'computing', name: 'Computing', art: 'laptop' },
  { id: 'appliances', name: 'Small Appliances', art: 'fan' },
  { id: 'power', name: 'Power & Accessories', art: 'powerbank' },
];

const productImages = JSON.parse(readFileSync(new URL('./product-images.json', import.meta.url), 'utf8'));

const p = (o) => {
  const parts = o.id.split('-');
  const suffix = parts.find((part) => /^\d/.test(part)) || parts[1] || '';
  const shot = productImages[o.id];
  return {
  ...o,
  sku: `NYM-${parts[0].toUpperCase()}-${suffix.toUpperCase()}`,
  jumiaUrl: jumia(`${o.brand} ${o.name}`.replace(/\s+/g, ' ')),
  image: shot?.image || null,
  imageCredit: shot ? {
    title: shot.title,
    creator: shot.creator,
    license: shot.license,
    licenseUrl: shot.license_url,
    source: shot.source,
    provider: shot.provider || 'Wikimedia Commons',
  } : null,
  };
};

export const products = [
  p({
    id: 'ramtons-toaster-2slice', name: '2-Slice Toaster', brand: 'Ramtons', category: 'kitchen',
    price: 2995, compareAt: 3500, stock: 24, rating: 4.6, reviews: 214, art: 'toaster', tone: 'clay',
    badge: 'Best seller',
    description: 'Compact 750W toaster with six browning levels and a slide-out crumb tray. Fits two slices of bread or a halved bagel.',
    specs: ['Power: 750W', '6 browning settings', 'Cancel / defrost / reheat', 'Slide-out crumb tray'],
  }),
  p({
    id: 'nunix-kettle-18', name: '1.8L Stainless Steel Electric Kettle', brand: 'Nunix', category: 'kitchen',
    price: 1499, compareAt: 1999, stock: 58, rating: 4.5, reviews: 1320, art: 'kettle', tone: 'sand',
    badge: 'Deal',
    description: 'Fast-boiling 1500W kettle with a brushed steel body, water-level window and auto shut-off when the water runs dry.',
    specs: ['Capacity: 1.8L', 'Power: 1500W', 'Auto shut-off', '360° swivel base'],
  }),
  p({
    id: 'sonifer-kettle-2l', name: '2L Cordless Electric Kettle', brand: 'Sonifer', category: 'kitchen',
    price: 1850, compareAt: 2400, stock: 31, rating: 4.3, reviews: 486, art: 'kettle', tone: 'sage',
    description: 'Family-size cordless kettle with a concealed heating element and boil-dry protection. Great for tea rounds and instant noodles.',
    specs: ['Capacity: 2L', 'Power: 1800W', 'Concealed element', 'Boil-dry protection'],
  }),
  p({
    id: 'ramtons-gas-cooker-4b', name: '4-Burner Gas Cooker with Oven', brand: 'Ramtons', category: 'kitchen',
    price: 27999, compareAt: 32000, stock: 7, rating: 4.4, reviews: 168, art: 'cooker', tone: 'slate',
    badge: 'Free delivery',
    description: 'Freestanding 50×50cm cooker with four burners, a 40L oven and grill. Auto-ignition and a glass lid keep the kitchen tidy.',
    specs: ['4 gas burners', '40L oven + grill', 'Auto ignition', 'Glass lid'],
  }),
  p({
    id: 'bruhm-microwave-20l', name: '20L Digital Microwave Oven', brand: 'Bruhm', category: 'kitchen',
    price: 11499, compareAt: 13500, stock: 12, rating: 4.5, reviews: 97, art: 'microwave', tone: 'sky',
    description: '700W digital microwave with eight auto-cook menus, child lock and a mirror finish that wipes clean.',
    specs: ['Capacity: 20L', 'Power: 700W', '8 auto menus', 'Child lock'],
  }),
  p({
    id: 'mika-blender-3in1', name: '3-in-1 Blender with Grinder & Mill', brand: 'Mika', category: 'kitchen',
    price: 4299, compareAt: 5200, stock: 19, rating: 4.4, reviews: 342, art: 'blender', tone: 'rose',
    description: '500W blender with a 1.5L jug, dry mill and grinder attachments. Handles smoothies, spices and groundnut paste.',
    specs: ['Power: 500W', '1.5L jug', 'Grinder + mill included', '2 speeds + pulse'],
  }),
  p({
    id: 'vonhotpoint-blender-2l', name: '2L Blender with Glass Jar', brand: 'Von Hotpoint', category: 'kitchen',
    price: 5450, compareAt: 6200, stock: 15, rating: 4.6, reviews: 211, art: 'blender', tone: 'sage',
    description: 'Heavy-duty 800W blender with a thick glass jar, stainless blades and a safety interlock on the lid.',
    specs: ['Power: 800W', '2L glass jar', 'Stainless steel blades', 'Safety interlock'],
  }),
  p({
    id: 'ramtons-sandwich-maker', name: '4-Slice Sandwich Maker', brand: 'Ramtons', category: 'kitchen',
    price: 3250, compareAt: 3900, stock: 22, rating: 4.2, reviews: 154, art: 'sandwich', tone: 'sand',
    description: 'Non-stick sandwich press that seals four toasties at once, with cool-touch handles and a ready light.',
    specs: ['4-slice capacity', 'Non-stick plates', 'Cool-touch handle', 'Power: 1200W'],
  }),
  p({
    id: 'sonifer-airfryer-5l', name: '5L Digital Air Fryer', brand: 'Sonifer', category: 'kitchen',
    price: 6999, compareAt: 8500, stock: 9, rating: 4.7, reviews: 289, art: 'airfryer', tone: 'clay',
    badge: 'Trending',
    description: '1500W air fryer with a 5L basket, eight presets and a shake reminder. Chips, chicken and mandazi with a fraction of the oil.',
    specs: ['Capacity: 5L', 'Power: 1500W', '8 presets', 'Dishwasher-safe basket'],
  }),
  p({
    id: 'vonhotpoint-fridge-90l', name: '90L Single Door Fridge', brand: 'Von Hotpoint', category: 'kitchen',
    price: 23500, compareAt: 26500, stock: 6, rating: 4.3, reviews: 74, art: 'fridge', tone: 'sky',
    description: 'Energy-efficient 90L fridge with a chiller tray and adjustable shelves. Ideal for bedsitters and small families.',
    specs: ['Capacity: 90L', 'Energy class A+', 'Chiller tray', 'Reversible door'],
  }),
  p({
    id: 'tefal-cookware-5pc', name: '5-Piece Non-Stick Cookware Set', brand: 'Tefal', category: 'cookware',
    price: 8999, compareAt: 11000, stock: 11, rating: 4.8, reviews: 132, art: 'cookware', tone: 'slate',
    badge: 'Top rated',
    description: 'Aluminium pans with a durable non-stick coating and stay-cool handles. Includes two frying pans and three saucepans with lids.',
    specs: ['5 pieces', 'Non-stick interior', 'Stay-cool handles', 'Gas & electric hobs'],
  }),
  p({
    id: 'granite-cookware-5pc', name: 'Granite Coated Cookware Set', brand: 'Generic', category: 'cookware',
    price: 4350, compareAt: 5600, stock: 26, rating: 4.1, reviews: 402, art: 'cookware', tone: 'clay',
    description: 'Speckled granite-finish pots and pans that release food easily and clean up with a quick wipe.',
    specs: ['5 pieces', 'Granite non-stick', 'Tempered glass lids', 'Induction ready'],
  }),
  p({
    id: 'sufuria-set-3', name: '3-Piece Aluminium Cooking Pot Set', brand: 'Pembe', category: 'cookware',
    price: 2200, compareAt: 2700, stock: 44, rating: 4.2, reviews: 610, art: 'pot', tone: 'sand',
    description: 'Everyday sufuria set in heavy-gauge aluminium with tight-fitting lids. The kitchen workhorse for ugali, stews and rice.',
    specs: ['3 sizes: 3L / 4.5L / 6L', 'Heavy-gauge aluminium', 'Tight lids', 'Even heat distribution'],
  }),
  p({
    id: 'prestige-pressure-5l', name: '5L Pressure Cooker', brand: 'Prestige', category: 'cookware',
    price: 6750, compareAt: 7900, stock: 13, rating: 4.6, reviews: 88, art: 'pressure', tone: 'slate',
    description: 'Cuts cooking time by up to 60% for beans, meat and githeri. Triple-safety valve and a locking lid.',
    specs: ['Capacity: 5L', 'Triple safety system', 'Locking lid', 'Works on gas'],
  }),
  p({
    id: 'cutlery-24pc', name: '24-Piece Stainless Steel Cutlery Set', brand: 'Generic', category: 'cookware',
    price: 2499, compareAt: 3200, stock: 33, rating: 4.3, reviews: 176, art: 'cutlery', tone: 'sky',
    description: 'Mirror-polished 18/10 stainless cutlery for six settings, packed in a gift box.',
    specs: ['24 pieces / 6 settings', '18/10 stainless steel', 'Mirror polish', 'Gift box'],
  }),
  p({
    id: 'chopping-board-3', name: 'Wooden Chopping Board Set (3 Pack)', brand: 'Generic', category: 'cookware',
    price: 899, compareAt: 1200, stock: 61, rating: 4.0, reviews: 233, art: 'board', tone: 'sand',
    description: 'Three acacia boards in graduated sizes, each with a hanging hole and a juice groove.',
    specs: ['3 boards', 'Acacia wood', 'Juice groove', 'Hand wash'],
  }),
  p({
    id: 'dinner-set-12', name: '12-Piece Porcelain Dinner Set', brand: 'Generic', category: 'cookware',
    price: 3899, compareAt: 4800, stock: 18, rating: 4.4, reviews: 145, art: 'dinner', tone: 'rose',
    description: 'Service for four in chip-resistant porcelain: dinner plates, side plates, bowls and mugs.',
    specs: ['12 pieces / 4 settings', 'Porcelain', 'Microwave safe', 'Dishwasher safe'],
  }),
  p({
    id: 'glass-jars-5', name: 'Airtight Glass Storage Jars (5 Pack)', brand: 'Generic', category: 'cookware',
    price: 1450, compareAt: 1900, stock: 37, rating: 4.5, reviews: 198, art: 'jar', tone: 'sage',
    description: 'Bamboo-lidded borosilicate jars for cereals, spices and coffee. Keeps the pantry dry and visible.',
    specs: ['5 jars, 500ml–1.5L', 'Borosilicate glass', 'Bamboo lids', 'Airtight seal'],
  }),
  p({
    id: 'omo-4kg', name: 'Fast Action Liquid Detergent 3L', brand: 'Omo', category: 'laundry',
    price: 1120, compareAt: 1290, stock: 72, rating: 4.7, reviews: 1544, art: 'powder', tone: 'sky',
    description: 'Concentrated liquid detergent that lifts stains even in cold water and keeps colours bright wash after wash. The measuring cap doses precisely for hand wash or machine loads.',
    specs: ['3L bottle', 'Stain lift formula', 'Machine & hand wash', 'Fresh scent'],
  }),
  p({
    id: 'sunlight-dish-3pack', name: 'Dishwashing Liquid 750ml (3 Pack)', brand: 'Sunlight', category: 'cleaning',
    price: 690, compareAt: 810, stock: 96, rating: 4.6, reviews: 890, art: 'dishsoap', tone: 'sage',
    description: 'Lemon-fresh grease cutter that rinses clean. Three bottles keep the sink stocked for the month.',
    specs: ['3 × 750ml', 'Lemon scent', 'Cuts grease fast', 'Gentle on hands'],
  }),
  p({
    id: 'dettol-disinfectant-5l', name: 'Multi-Purpose Disinfectant 5L', brand: 'Dettol', category: 'cleaning',
    price: 2150, compareAt: 2450, stock: 28, rating: 4.8, reviews: 356, art: 'disinfectant', tone: 'clay',
    description: 'Hospital-grade disinfectant for floors, surfaces and laundry. Dilutes to make up to 25 litres of cleaner.',
    specs: ['5L bottle', 'Kills 99.9% of germs', 'Floors, surfaces, laundry', 'Pine scent'],
  }),
  p({
    id: 'harpic-750', name: 'Toilet Cleaner 750ml', brand: 'Harpic', category: 'cleaning',
    price: 320, compareAt: 380, stock: 120, rating: 4.6, reviews: 720, art: 'toiletcleaner', tone: 'sky',
    description: 'Thick gel that clings to the bowl and lifts limescale. The angled neck reaches under the rim.',
    specs: ['750ml', 'Thick gel formula', 'Limescale removal', 'Angled neck'],
  }),
  p({
    id: 'domestos-15l', name: 'Bleach 1.5L', brand: 'Domestos', category: 'cleaning',
    price: 340, compareAt: 400, stock: 84, rating: 4.5, reviews: 412, art: 'bleach', tone: 'sand',
    description: 'Thick bleach for drains, toilets and whitening. Kills germs and keeps the bathroom smelling clean.',
    specs: ['1.5L', 'Thick formula', 'Drains & toilets', 'Whitens fabrics'],
  }),
  p({
    id: 'velvex-toilet-10', name: '2-Ply Toilet Paper (10 Rolls)', brand: 'Velvex', category: 'cleaning',
    price: 620, compareAt: 750, stock: 140, rating: 4.4, reviews: 980, art: 'tissue', tone: 'rose',
    description: 'Soft two-ply tissue with 200 sheets per roll. Bulk pack for the whole house.',
    specs: ['10 rolls', '2-ply', '200 sheets/roll', 'FSC certified'],
  }),
  p({
    id: 'microfiber-mop', name: 'Microfiber Floor Mop with Bucket', brand: 'Generic', category: 'cleaning',
    price: 2350, compareAt: 2900, stock: 25, rating: 4.3, reviews: 167, art: 'mop', tone: 'sage',
    description: 'Flat mop with a 360° swivel head and a wringer bucket. Two microfiber pads included.',
    specs: ['Includes bucket', '2 microfiber pads', '360° swivel head', 'Telescopic handle'],
  }),
  p({
    id: 'spin-mop-360', name: '360° Spin Mop with Bucket', brand: 'Generic', category: 'cleaning',
    price: 2950, compareAt: 3600, stock: 17, rating: 4.2, reviews: 203, art: 'spinmop', tone: 'sky',
    description: 'Foot-pedal spin bucket wrings the mop without bending. Twin microfiber heads for tiled and wooden floors.',
    specs: ['Spin-dry bucket', 'Foot pedal', '2 mop heads', 'Stainless steel handle'],
  }),
  p({
    id: 'broom-dustpan', name: 'Soft Broom & Dustpan Set', brand: 'Generic', category: 'cleaning',
    price: 550, compareAt: 700, stock: 66, rating: 4.0, reviews: 311, art: 'broom', tone: 'sand',
    description: 'Long-handled broom with a clip-on dustpan and rubber lip for a clean sweep.',
    specs: ['Long handle', 'Clip-on dustpan', 'Rubber lip', 'Indoor use'],
  }),
  p({
    id: 'pedal-bin-20l', name: '20L Plastic Pedal Bin', brand: 'Generic', category: 'cleaning',
    price: 1650, compareAt: 2100, stock: 29, rating: 4.2, reviews: 88, art: 'bin', tone: 'slate',
    description: 'Odour-sealing pedal bin with a removable inner bucket and a soft-close lid.',
    specs: ['Capacity: 20L', 'Soft-close lid', 'Removable liner', 'Non-slip base'],
  }),
  p({
    id: 'laundry-basket-40l', name: '40L Laundry Basket', brand: 'Generic', category: 'laundry',
    price: 1299, compareAt: 1700, stock: 41, rating: 4.1, reviews: 142, art: 'basket', tone: 'clay',
    description: 'Vented plastic basket with cut-out handles that carries a full machine load without warping.',
    specs: ['Capacity: 40L', 'Vented sides', 'Cut-out handles', 'Stackable'],
  }),
  p({
    id: 'bedding-set-queen', name: '6-Piece Cotton Bedding Set (Queen)', brand: 'Generic', category: 'bedding',
    price: 4999, compareAt: 6500, stock: 20, rating: 4.5, reviews: 224, art: 'bedding', tone: 'rose',
    badge: 'New in',
    description: 'Soft 200-thread-count cotton duvet cover, fitted sheet, flat sheet and two pillowcases.',
    specs: ['Queen size', '200 thread count', '100% cotton', 'Machine washable'],
  }),
  p({
    id: 'memory-pillow-2', name: 'Memory Foam Pillows (2 Pack)', brand: 'Generic', category: 'bedding',
    price: 2899, compareAt: 3600, stock: 23, rating: 4.4, reviews: 189, art: 'pillow', tone: 'sand',
    description: 'Contoured memory foam pillows with breathable covers that keep their shape through the night.',
    specs: ['2 pillows', 'Memory foam', 'Washable cover', 'Medium firmness'],
  }),
  p({
    id: 'fleece-blanket', name: 'Fleece Blanket 200 × 220cm', brand: 'Generic', category: 'bedding',
    price: 2450, compareAt: 3100, stock: 35, rating: 4.6, reviews: 402, art: 'blanket', tone: 'clay',
    description: 'Plush anti-pill fleece that is warm without weight. Big enough for a queen bed or the sofa.',
    specs: ['200 × 220cm', 'Anti-pill fleece', 'Machine washable', 'Double-sided'],
  }),
  p({
    id: 'bath-towel-4', name: 'Cotton Bath Towel Set (4 Pack)', brand: 'Generic', category: 'bedding',
    price: 1899, compareAt: 2400, stock: 38, rating: 4.3, reviews: 167, art: 'towel', tone: 'sage',
    description: 'Two bath towels and two hand towels in combed cotton that stay soft after washing.',
    specs: ['4 pieces', 'Combed cotton', '600 GSM', 'Quick dry'],
  }),
  p({
    id: 'shower-curtain', name: 'Shower Curtain with Hooks', brand: 'Generic', category: 'bedding',
    price: 1150, compareAt: 1500, stock: 32, rating: 4.1, reviews: 96, art: 'shower', tone: 'sky',
    description: 'Water-repellent polyester curtain with weighted hem and twelve rust-proof hooks.',
    specs: ['180 × 200cm', 'Water repellent', '12 hooks included', 'Reinforced eyelets'],
  }),
  p({
    id: 'storage-rack-5t', name: '5-Tier Plastic Storage Rack', brand: 'Generic', category: 'storage',
    price: 3499, compareAt: 4200, stock: 16, rating: 4.3, reviews: 118, art: 'rack', tone: 'slate',
    description: 'Snap-together shelving for the pantry, store room or balcony. Holds up to 10kg per shelf.',
    specs: ['5 tiers', '10kg per shelf', 'Tool-free assembly', 'Ventilated shelves'],
  }),
  p({
    id: 'storage-box-3', name: 'Storage Box Set (3 Pack)', brand: 'Generic', category: 'storage',
    price: 1750, compareAt: 2200, stock: 45, rating: 4.2, reviews: 154, art: 'box', tone: 'sand',
    description: 'Stackable lidded boxes for clothes, toys and paperwork. Clear fronts keep contents visible.',
    specs: ['3 boxes', 'Lidded & stackable', 'Clear front', 'Assorted sizes'],
  }),
  p({
    id: 'wall-clock-12', name: '12" Silent Wall Clock', brand: 'Generic', category: 'storage',
    price: 950, compareAt: 1250, stock: 52, rating: 4.4, reviews: 260, art: 'clock', tone: 'sage',
    description: 'Sweep-movement clock with a large face you can read across the room. No ticking.',
    specs: ['30cm face', 'Silent sweep movement', 'Battery powered', 'Glass cover'],
  }),
  p({
    id: 'ironing-board', name: 'Ironing Board with Iron Rest', brand: 'Generic', category: 'storage',
    price: 2250, compareAt: 2800, stock: 21, rating: 4.2, reviews: 87, art: 'ironboard', tone: 'sky',
    description: 'Height-adjustable board with a heat-resistant cotton cover and a fold-away iron shelf.',
    specs: ['Height adjustable', 'Cotton cover', 'Iron rest', 'Fold-flat legs'],
  }),
  p({
    id: 'philips-steam-iron', name: '2000W Steam Iron', brand: 'Philips', category: 'storage',
    price: 4650, compareAt: 5400, stock: 14, rating: 4.6, reviews: 331, art: 'iron', tone: 'rose',
    description: 'Ceramic soleplate with a 220ml tank and a 120g steam boost for stubborn creases.',
    specs: ['Power: 2000W', 'Ceramic soleplate', '220ml tank', 'Steam boost'],
  }),
  p({
    id: 'extension-4way', name: '4-Way Surge Protected Extension', brand: 'Generic', category: 'storage',
    price: 850, compareAt: 1100, stock: 73, rating: 4.3, reviews: 407, art: 'cable', tone: 'clay',
    description: 'Three-metre extension with four sockets, a master switch and surge protection for sensitive electronics.',
    specs: ['4 sockets', '3m cable', 'Surge protection', 'Master switch'],
  }),

  // ---------------------------------------------------------------- electronics
  p({
    id: 'samsung-galaxy-a16', name: 'Galaxy A16 128GB', brand: 'Samsung', category: 'phones',
    price: 21499, compareAt: 24999, stock: 18, rating: 4.5, reviews: 812, art: 'phone', tone: 'sky',
    badge: 'Best seller',
    description: 'Slim 6.7-inch AMOLED phone with a 50MP camera, a 5,000mAh battery and four years of Android upgrades. Dual SIM and 128GB of storage handle work chats and photos without a microSD card.',
    specs: ['6.7" AMOLED 90Hz', '50MP triple camera', '5,000mAh battery', '128GB + 4GB RAM'],
  }),
  p({
    id: 'tecno-spark-30c', name: 'Spark 30C 128GB', brand: 'Tecno', category: 'phones',
    price: 13999, compareAt: 15999, stock: 42, rating: 4.4, reviews: 1204, art: 'phone', tone: 'sand',
    badge: 'Deal',
    description: 'Budget-friendly 6.6-inch phone with a 50MP camera and 18W fast charging. The 128GB of storage leaves room for music, photos and the apps a first smartphone needs.',
    specs: ['6.6" HD+ 120Hz', '50MP AI camera', '5,000mAh · 18W', '128GB + 4GB RAM'],
  }),
  p({
    id: 'infinix-hot-50i', name: 'Hot 50i 256GB', brand: 'Infinix', category: 'phones',
    price: 15499, compareAt: 17999, stock: 26, rating: 4.4, reviews: 638, art: 'phone', tone: 'slate',
    description: 'Big 6.7-inch display and a 5,000mAh battery that lasts a full day of streaming. Ships with 256GB of storage, a 50MP main camera and a side fingerprint reader.',
    specs: ['6.7" HD+ 120Hz', '50MP camera', '5,000mAh · 18W', '256GB + 6GB RAM'],
  }),
  p({
    id: 'itel-a70', name: 'A70 128GB', brand: 'itel', category: 'phones',
    price: 9799, compareAt: 11499, stock: 55, rating: 4.2, reviews: 2310, art: 'phone', tone: 'rose',
    description: 'Affordable Android phone with a 6.6-inch screen, 5,000mAh battery and fingerprint unlock. A dependable first smartphone for calls, WhatsApp and mobile money.',
    specs: ['6.6" HD+', '5,000mAh battery', '128GB + 3GB RAM', 'Fingerprint unlock'],
  }),
  p({
    id: 'redmi-14c', name: 'Redmi 14C 128GB', brand: 'Xiaomi', category: 'phones',
    price: 15999, compareAt: 18499, stock: 33, rating: 4.5, reviews: 947, art: 'phone', tone: 'sage',
    description: 'Large 6.88-inch 120Hz screen with a 50MP camera and a 5,160mAh battery. Supports 18W fast charging and comes with 128GB of storage plus a 33W charger in the box.',
    specs: ['6.88" 120Hz', '50MP dual camera', '5,160mAh · 18W', '128GB + 6GB RAM'],
  }),
  p({
    id: 'nokia-105', name: '105 Dual SIM Feature Phone', brand: 'Nokia', category: 'phones',
    price: 2899, compareAt: 3499, stock: 120, rating: 4.3, reviews: 1560, art: 'phone', tone: 'clay',
    description: 'Rugged feature phone with a torch, FM radio and a battery that runs for days. Dual SIM slots keep a work and a personal line in one pocket.',
    specs: ['1.8" colour screen', 'FM radio + torch', 'Dual SIM', 'Up to 12 days standby'],
  }),

  p({
    id: 'hisense-43a4k', name: '43" A4K Smart TV', brand: 'Hisense', category: 'tv-audio',
    price: 32999, compareAt: 39999, stock: 15, rating: 4.4, reviews: 612, art: 'tv', tone: 'slate',
    badge: 'Deal',
    description: 'Full HD smart TV with VIDAA, Netflix, YouTube and Showmax already installed. Two HDMI ports and a USB port make it easy to add a soundbar, console or flash drive.',
    specs: ['43" Full HD', 'VIDAA smart OS', '2× HDMI, 1× USB', 'Built-in Wi-Fi'],
  }),
  p({
    id: 'tcl-32s5400', name: '32" S5400 Smart TV', brand: 'TCL', category: 'tv-audio',
    price: 19999, compareAt: 23999, stock: 28, rating: 4.3, reviews: 884, art: 'tv', tone: 'sky',
    description: 'Compact HD smart TV running Google TV with Chromecast and voice search. Small enough for a bedsitter wall, bright enough for a sunny sitting room.',
    specs: ['32" HD', 'Google TV', 'Chromecast built-in', '2× HDMI'],
  }),
  p({
    id: 'samsung-55cu8000', name: '55" CU8000 Crystal UHD TV', brand: 'Samsung', category: 'tv-audio',
    price: 64999, compareAt: 74999, stock: 8, rating: 4.6, reviews: 233, art: 'tv', tone: 'slate',
    badge: 'Premium',
    description: '4K Crystal UHD panel with HDR, Motion Xcelerator and the Tizen smart hub. Three HDMI ports and a slim AirSlim frame keep a wall mount looking tidy.',
    specs: ['55" 4K UHD', 'HDR10+', 'Tizen smart hub', '3× HDMI'],
  }),
  p({
    id: 'lg-soundbar-s65t', name: 'S65T 3.1ch Soundbar', brand: 'LG', category: 'tv-audio',
    price: 24999, compareAt: 29999, stock: 12, rating: 4.4, reviews: 158, art: 'speaker', tone: 'slate',
    description: '3.1-channel soundbar with a wireless subwoofer and 300W of output. Bluetooth and optical inputs pair with most TVs in a couple of minutes.',
    specs: ['3.1 channels', '300W output', 'Wireless subwoofer', 'Bluetooth + optical'],
  }),
  p({
    id: 'jbl-go4', name: 'Go 4 Portable Bluetooth Speaker', brand: 'JBL', category: 'tv-audio',
    price: 6499, compareAt: 7999, stock: 46, rating: 4.7, reviews: 1290, art: 'speaker', tone: 'rose',
    badge: 'Trending',
    description: 'Pocket-size speaker with JBL Pro Sound, IP67 waterproofing and seven hours of playtime. The strap clips to a bag for trips, picnics and the shower.',
    specs: ['JBL Pro Sound', 'IP67 waterproof', '7h playtime', 'USB-C charging'],
  }),
  p({
    id: 'oraimo-freepods-4', name: 'FreePods 4 ANC Earbuds', brand: 'Oraimo', category: 'tv-audio',
    price: 3299, compareAt: 4199, stock: 64, rating: 4.4, reviews: 2040, art: 'headphones', tone: 'sage',
    description: 'True wireless earbuds with active noise cancellation and 35.5 hours of total playtime with the case. Touch controls, a low-latency game mode and USB-C charging.',
    specs: ['ANC up to 35dB', '35.5h with case', 'Bluetooth 5.3', 'IPX5 sweat resistant'],
  }),
  p({
    id: 'sony-wh-ch520', name: 'WH-CH520 Wireless Headphones', brand: 'Sony', category: 'tv-audio',
    price: 7499, compareAt: 8999, stock: 22, rating: 4.6, reviews: 476, art: 'headphones', tone: 'slate',
    description: 'Lightweight on-ear headphones with 50 hours of battery and multipoint pairing. Three minutes on the charger buys another 90 minutes of playback.',
    specs: ['50h battery', 'Multipoint Bluetooth', 'On-ear lightweight', 'USB-C quick charge'],
  }),

  p({
    id: 'hp-250-g9', name: '250 G9 Core i5 8GB/512GB', brand: 'HP', category: 'computing',
    price: 62999, compareAt: 69999, stock: 9, rating: 4.5, reviews: 214, art: 'laptop', tone: 'slate',
    badge: 'Best seller',
    description: '15.6-inch business laptop with a 12th-gen Core i5, 8GB RAM and a 512GB SSD. Ships with Windows 11 Pro, a full keyboard and a webcam shutter for meetings.',
    specs: ['Core i5-1235U', '8GB DDR4 · 512GB SSD', '15.6" FHD', 'Windows 11 Pro'],
  }),
  p({
    id: 'lenovo-ideapad-slim3', name: 'IdeaPad Slim 3 Ryzen 5', brand: 'Lenovo', category: 'computing',
    price: 54999, compareAt: 61999, stock: 11, rating: 4.4, reviews: 187, art: 'laptop', tone: 'sky',
    description: 'Slim 15.6-inch laptop with a Ryzen 5 processor, 8GB of RAM and a 512GB SSD. It weighs 1.6kg and charges over USB-C, so it travels easily between home and office.',
    specs: ['Ryzen 5 7520U', '8GB LPDDR5 · 512GB SSD', '15.6" FHD', '1.6kg'],
  }),
  p({
    id: 'asus-vivobook-15', name: 'Vivobook 15 Core i3', brand: 'Asus', category: 'computing',
    price: 47999, compareAt: 52999, stock: 14, rating: 4.3, reviews: 143, art: 'laptop', tone: 'sand',
    description: 'Everyday 15.6-inch laptop for browsing, classes and office work. The 512GB SSD boots quickly and the backlit keyboard helps when the power goes out.',
    specs: ['Core i3-1215U', '8GB RAM · 512GB SSD', '15.6" FHD', 'Backlit keyboard'],
  }),
  p({
    id: 'canon-pixma-g3430', name: 'PIXMA G3430 All-in-One Printer', brand: 'Canon', category: 'computing',
    price: 27999, compareAt: 31999, stock: 13, rating: 4.4, reviews: 268, art: 'printer', tone: 'clay',
    description: 'Refillable ink tank printer that prints, scans and copies over Wi-Fi. The bundled ink bottles cover thousands of pages, so the cost per copy stays low.',
    specs: ['Print/scan/copy', 'Wi-Fi + USB', 'Refillable ink tanks', 'Up to 7,600 pages'],
  }),
  p({
    id: 'epson-l3250', name: 'EcoTank L3250 All-in-One', brand: 'Epson', category: 'computing',
    price: 29999, compareAt: 34999, stock: 10, rating: 4.5, reviews: 391, art: 'printer', tone: 'sage',
    description: 'Compact EcoTank printer with Wi-Fi, Epson Smart Panel and spill-free refill bottles. Prints, scans and copies A4 documents, school work and photos.',
    specs: ['Print/scan/copy', 'Wi-Fi Direct', 'Spill-free refills', 'Up to 4,500 pages'],
  }),
  p({
    id: 'logitech-mk240', name: 'MK240 Wireless Keyboard & Mouse', brand: 'Logitech', category: 'computing',
    price: 2899, compareAt: 3499, stock: 57, rating: 4.4, reviews: 512, art: 'keyboard', tone: 'sky',
    description: 'Compact wireless keyboard and mouse combo with a spill-resistant layout. One USB receiver pairs both, and the batteries last up to two years.',
    specs: ['Keyboard + mouse', '2.4GHz receiver', 'Spill resistant', 'Long battery life'],
  }),
  p({
    id: 'wd-elements-1tb', name: 'Elements 1TB Portable Drive', brand: 'WD', category: 'computing',
    price: 6999, compareAt: 8299, stock: 34, rating: 4.6, reviews: 705, art: 'drive', tone: 'slate',
    description: 'Pocket-sized USB 3.0 hard drive for backups, photos and work files. Plug and play with Windows and macOS, with no power adapter needed.',
    specs: ['1TB capacity', 'USB 3.0', 'Plug and play', '2-year warranty'],
  }),
  p({
    id: 'tplink-archer-c6', name: 'Archer C6 AC1200 Router', brand: 'TP-Link', category: 'computing',
    price: 4299, compareAt: 5299, stock: 41, rating: 4.5, reviews: 1338, art: 'router', tone: 'sand',
    description: 'Dual-band Wi-Fi router with four antennas and MU-MIMO for busy homes. Covers a two-bedroom house and keeps up to 30 devices connected.',
    specs: ['AC1200 dual band', '4 antennas · MU-MIMO', '4× LAN ports', 'App setup'],
  }),

  p({
    id: 'ramtons-standing-fan-16', name: '16" Standing Fan', brand: 'Ramtons', category: 'appliances',
    price: 5499, compareAt: 6499, stock: 27, rating: 4.3, reviews: 421, art: 'fan', tone: 'sky',
    description: 'Tall pedestal fan with three speeds, oscillation and adjustable height. Moves plenty of air across a sitting room during the hot months.',
    specs: ['16" blades', '3 speeds + oscillation', 'Adjustable height', 'Low-noise motor'],
  }),
  p({
    id: 'sayona-rechargeable-fan', name: '12" Rechargeable Fan with Light', brand: 'Sayona', category: 'appliances',
    price: 4299, compareAt: 5199, stock: 38, rating: 4.2, reviews: 967, art: 'fan', tone: 'sage',
    description: 'Rechargeable fan with a built-in LED lamp and a USB charging point. Keeps running through power cuts for up to eight hours on a full charge.',
    specs: ['12" blades', '8h battery backup', 'LED lamp', 'USB charging port'],
  }),
  p({
    id: 'vonhotpoint-vacuum', name: '1600W Vacuum Cleaner', brand: 'VonHotpoint', category: 'appliances',
    price: 9999, compareAt: 12499, stock: 16, rating: 4.3, reviews: 288, art: 'vacuum', tone: 'clay',
    description: 'Canister vacuum with 1600W of suction and a washable HEPA filter. Comes with floor, crevice and brush tools for carpets, sofas and car seats.',
    specs: ['1600W motor', '2L dust capacity', 'HEPA filter', '3 attachments'],
  }),
  p({
    id: 'nexus-water-dispenser', name: 'Hot & Cold Water Dispenser', brand: 'Nexus', category: 'appliances',
    price: 12999, compareAt: 15499, stock: 12, rating: 4.2, reviews: 176, art: 'dispenser', tone: 'sky',
    description: 'Freestanding dispenser with hot and cold taps and a lower cabinet for the bottle. The hot tap has a child lock and the drip tray lifts out for cleaning.',
    specs: ['Hot & cold taps', 'Bottle cabinet', 'Child-safe hot tap', '1,000W heating'],
  }),
  p({
    id: 'hisense-split-ac-15', name: '1.5HP Split Air Conditioner', brand: 'Hisense', category: 'appliances',
    price: 54999, compareAt: 62999, stock: 7, rating: 4.4, reviews: 96, art: 'ac', tone: 'slate',
    description: 'Energy-efficient 1.5HP inverter unit for bedrooms and sitting rooms. Cools quickly, runs quietly and includes a remote with timer and sleep mode.',
    specs: ['1.5HP inverter', 'Copper condenser', 'Remote + timer', 'Installation kit included'],
  }),
  p({
    id: 'ramtons-air-cooler', name: '7L Air Cooler', brand: 'Ramtons', category: 'appliances',
    price: 11499, compareAt: 13999, stock: 14, rating: 4.1, reviews: 152, art: 'fan', tone: 'sand',
    description: 'Evaporative air cooler with a 7L tank, three speeds and a swing louvre. Uses far less power than an air conditioner and doubles as a fan.',
    specs: ['7L water tank', '3 speeds', 'Swing louvre', 'Honeycomb pads'],
  }),

  p({
    id: 'oraimo-powerbank-20k', name: '20,000mAh Power Bank', brand: 'Oraimo', category: 'power',
    price: 2999, compareAt: 3699, stock: 72, rating: 4.5, reviews: 3180, art: 'powerbank', tone: 'clay',
    badge: 'Best seller',
    description: 'High-capacity power bank that recharges a phone four or five times. Two USB outputs and a USB-C input, with a digital display for the remaining charge.',
    specs: ['20,000mAh', '2× USB output', 'USB-C input', 'LED charge display'],
  }),
  p({
    id: 'anker-65w-charger', name: '65W GaN Charger', brand: 'Anker', category: 'power',
    price: 4499, compareAt: 5499, stock: 44, rating: 4.6, reviews: 512, art: 'cable', tone: 'sky',
    description: 'Compact GaN charger that powers a laptop, tablet and phone from one plug. Two USB-C ports and one USB-A port share 65W intelligently.',
    specs: ['65W total output', '2× USB-C + 1× USB-A', 'GaN compact design', 'Foldable pins'],
  }),
  p({
    id: 'apc-ups-650', name: 'Back-UPS 650VA', brand: 'APC', category: 'power',
    price: 9999, compareAt: 11499, stock: 18, rating: 4.5, reviews: 208, art: 'ups', tone: 'slate',
    description: 'Desktop UPS that keeps a router, TV and laptop alive through short outages. Gives enough time to save work and shut down safely.',
    specs: ['650VA / 400W', '4× IEC outlets', 'Surge protection', 'USB monitoring'],
  }),
  p({
    id: 'oraimo-usb-c-cable', name: 'USB-C Fast Charging Cable 1.5m', brand: 'Oraimo', category: 'power',
    price: 799, compareAt: 999, stock: 140, rating: 4.4, reviews: 1620, art: 'cable', tone: 'clay',
    description: 'Braided USB-C cable rated for 3A fast charging and 480Mbps data transfer. Reinforced connectors survive daily plugging into phones, laptops and power banks.',
    specs: ['1.5m braided', '3A fast charge', 'USB-C to USB-A', 'Reinforced joints'],
  }),
  p({
    id: 'solar-security-light', name: '100W Solar Security Light', brand: 'Generic', category: 'power',
    price: 2499, compareAt: 3199, stock: 61, rating: 4.2, reviews: 384, art: 'solar', tone: 'sand',
    description: 'Motion-sensor flood light with a separate solar panel and a remote control. Runs all night on a full charge and needs no wiring.',
    specs: ['100W LED', 'Motion sensor', 'Remote control', 'IP65 weatherproof'],
  }),
];

export const productById = new Map(products.map((item) => [item.id, item]));
