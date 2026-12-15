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
];

export const productById = new Map(products.map((item) => [item.id, item]));
