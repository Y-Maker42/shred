// Food data for the Food tab: barcode lookup + search (Open Food Facts, free and open),
// reading nutrition labels from a photo (on the phone, nothing uploaded) and common staples.

export const MEALS = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner'], ['snacks', 'Snacks']];
// n = nutrition per serving: kcal, p(rotein g), c(arbs g), f(at g), fiber g, sugar g, sodium mg, sat(urated fat) g
export const NKEYS = ['kcal', 'p', 'c', 'f', 'fiber', 'sugar', 'sodium', 'sat'];

const S = (name, unit, grams, kcal, p, c, f, fiber = 0, sugar = 0, sodium = 0) => ({ name, unit, grams, n: { kcal, p, c, f, fiber, sugar, sodium }, src: 'staple' });
// Typical values (USDA averages, rounded). Brands differ - scan the package when you have it.
export const STAPLES = [
  S('Chicken breast, cooked', '4 oz', 112, 187, 35, 0, 4, 0, 0, 84),
  S('Ground beef 90/10, cooked', '4 oz', 112, 245, 28, 0, 14, 0, 0, 80),
  S('Ground turkey 93/7, cooked', '4 oz', 112, 200, 27, 0, 10, 0, 0, 90),
  S('Sirloin steak, cooked', '4 oz', 112, 230, 34, 0, 10, 0, 0, 65),
  S('Salmon, cooked', '4 oz', 112, 233, 25, 0, 14, 0, 0, 69),
  S('Tilapia, cooked', '4 oz', 112, 145, 30, 0, 3, 0, 0, 63),
  S('Shrimp, cooked', '4 oz', 112, 112, 27, 0, 1, 0, 0, 125),
  S('Tuna, canned in water', '3 oz', 85, 99, 22, 0, 0.7, 0, 0, 280),
  S('Egg, large', '1 egg', 50, 72, 6.3, 0.4, 4.8, 0, 0.2, 71),
  S('Egg whites', '1/2 cup', 120, 63, 13, 1, 0, 0, 1, 200),
  S('Greek yogurt, nonfat plain', '1 cup', 227, 133, 23, 8, 0.7, 0, 7, 80),
  S('Cottage cheese 2%', '1/2 cup', 113, 92, 12, 5, 2.6, 0, 5, 350),
  S('Milk 2%', '1 cup', 244, 122, 8, 12, 4.8, 0, 12, 115),
  S('Whey protein powder', '1 scoop', 30, 120, 24, 3, 1.5, 0, 1, 130),
  S('Cheddar cheese', '1 oz', 28, 114, 7, 0.4, 9.4, 0, 0.1, 180),
  S('Tofu, firm', '1/2 cup', 126, 181, 22, 3.5, 11, 3, 1, 18),
  S('White rice, cooked', '1 cup', 158, 205, 4.3, 45, 0.4, 0.6, 0.1, 2),
  S('Brown rice, cooked', '1 cup', 195, 216, 5, 45, 1.8, 3.5, 0.7, 10),
  S('Oats, dry', '1/2 cup', 40, 150, 5, 27, 2.5, 4, 1, 0),
  S('Whole wheat bread', '1 slice', 32, 80, 4, 14, 1, 2, 2, 140),
  S('Pasta, cooked', '1 cup', 140, 220, 8, 43, 1.3, 2.5, 0.8, 1),
  S('Bagel, plain', '1 bagel', 105, 277, 11, 55, 1.4, 2.4, 6, 430),
  S('Flour tortilla, 8"', '1 tortilla', 49, 146, 4, 25, 3.6, 1.5, 1, 330),
  S('Potato, baked', '1 medium', 173, 161, 4.3, 37, 0.2, 3.8, 2, 17),
  S('Sweet potato, baked', '1 medium', 114, 103, 2.3, 24, 0.2, 3.8, 7, 41),
  S('Black beans, cooked', '1/2 cup', 86, 114, 7.6, 20, 0.5, 7.5, 0.3, 1),
  S('Banana', '1 medium', 118, 105, 1.3, 27, 0.4, 3.1, 14, 1),
  S('Apple', '1 medium', 182, 95, 0.5, 25, 0.3, 4.4, 19, 2),
  S('Orange', '1 medium', 131, 62, 1.2, 15.4, 0.2, 3.1, 12, 0),
  S('Blueberries', '1 cup', 148, 84, 1.1, 21, 0.5, 3.6, 15, 1),
  S('Strawberries', '1 cup', 152, 49, 1, 12, 0.5, 3, 7, 2),
  S('Broccoli, cooked', '1 cup', 156, 55, 3.7, 11, 0.6, 5.1, 2.2, 64),
  S('Green beans, cooked', '1 cup', 125, 44, 2.4, 10, 0.4, 4, 2, 1),
  S('Spinach, raw', '2 cups', 60, 14, 1.7, 2.2, 0.2, 1.3, 0.3, 47),
  S('Salad greens', '2 cups', 85, 15, 1, 3, 0, 2, 1, 25),
  S('Avocado', '1/2 fruit', 100, 160, 2, 8.5, 14.7, 6.7, 0.7, 7),
  S('Peanut butter', '2 tbsp', 32, 190, 7, 7, 16, 2, 3, 140),
  S('Almonds', '1 oz (~23)', 28, 164, 6, 6, 14, 3.5, 1.2, 0),
  S('Olive oil', '1 tbsp', 14, 119, 0, 0, 13.5, 0, 0, 0),
  S('Butter', '1 tbsp', 14, 102, 0.1, 0, 11.5, 0, 0, 90),
  S('Cheese pizza', '1 slice', 107, 285, 12, 36, 10, 2.5, 3.8, 640),
  S('Cola', '12 oz can', 368, 140, 0, 39, 0, 0, 39, 45),
  S('Beer, regular', '12 oz', 356, 153, 1.6, 13, 0, 0, 0, 14),
  S('Beer, light', '12 oz', 356, 103, 0.9, 5.8, 0, 0, 0, 14),
  S('Wine', '5 oz glass', 148, 123, 0.1, 3.8, 0, 0, 1, 7),
  S('Coffee, black', '1 cup', 237, 2, 0.3, 0, 0, 0, 0, 5),
];

const r1 = (n) => Math.round(n * 10) / 10;
const val = (x) => (x == null || x === '' || !Number.isFinite(+x) ? null : +x);

// ---------- Open Food Facts ----------
const OFF = 'https://world.openfoodfacts.org';
const FIELDS = 'code,product_name,brands,serving_size,serving_quantity,serving_quantity_unit,nutriments';

function fromOFF(p) {
  const n = p.nutriments || {};
  const kcal100 = val(n['energy-kcal_100g']) ?? (val(n.energy_100g) != null ? n.energy_100g / 4.184 : null);
  const per100 = kcal100 == null ? null : {
    kcal: kcal100, p: val(n.proteins_100g) ?? 0, c: val(n.carbohydrates_100g) ?? 0, f: val(n.fat_100g) ?? 0,
    fiber: val(n.fiber_100g) ?? 0, sugar: val(n.sugars_100g) ?? 0, sodium: (val(n.sodium_100g) ?? 0) * 1000, sat: val(n['saturated-fat_100g']) ?? 0,
  };
  const grams = val(p.serving_quantity) > 0 && (!p.serving_quantity_unit || /^(g|ml)$/i.test(p.serving_quantity_unit)) ? +p.serving_quantity : null;
  let unit, nut, g = grams;
  if (val(n['energy-kcal_serving']) != null) {
    unit = p.serving_size || '1 serving';
    nut = { kcal: +n['energy-kcal_serving'], p: val(n.proteins_serving) ?? 0, c: val(n.carbohydrates_serving) ?? 0, f: val(n.fat_serving) ?? 0, fiber: val(n.fiber_serving) ?? 0, sugar: val(n.sugars_serving) ?? 0, sodium: (val(n.sodium_serving) ?? 0) * 1000, sat: val(n['saturated-fat_serving']) ?? 0 };
  } else if (per100 && grams) {
    unit = p.serving_size || `${grams} g`;
    nut = Object.fromEntries(NKEYS.map((k) => [k, (per100[k] || 0) * grams / 100]));
  } else if (per100) {
    unit = '100 g'; g = 100; nut = per100;
  } else return null;
  for (const k of NKEYS) nut[k] = r1(nut[k] || 0);
  return { name: (p.product_name || 'Unnamed product').trim(), brand: (p.brands || '').split(',')[0].trim(), unit, grams: g, n: nut, code: p.code, src: 'off' };
}

export async function lookupBarcode(code) {
  const r = await fetch(`${OFF}/api/v2/product/${encodeURIComponent(code)}.json?fields=${FIELDS}`);
  if (!r.ok && r.status !== 404) throw new Error('lookup failed');
  const j = await r.json();
  return j.status === 1 && j.product ? fromOFF({ code, ...j.product }) : null;
}

// Open Food Facts' search service (the old /cgi/search.pl now asks for an account).
export async function searchOFF(q, signal) {
  const url = `https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&langs=en&page_size=25&fields=${FIELDS},product_name_en`;
  const r = await fetch(url, { signal });
  if (!r.ok) throw new Error('search failed');
  const j = await r.json();
  return (j.hits || [])
    .map((p) => fromOFF({ ...p, product_name: p.product_name_en || p.product_name, brands: (Array.isArray(p.brands) ? p.brands : [p.brands || '']).map((b) => String(b).replace(/^[a-z]{2}:/, '')).join(',') }))
    .filter((f, i, all) => f && f.name !== 'Unnamed product'
      && !(f.grams && f.grams < 5) // crowd-sourced typos like a "1 g" bar
      && all.findIndex((x) => x && x.name.toLowerCase() === f.name.toLowerCase() && x.brand.toLowerCase() === f.brand.toLowerCase() && x.n.kcal === f.n.kcal) === i);
}

export function searchLocal(q, mine) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hit = (f) => { const s = `${f.name} ${f.brand || ''}`.toLowerCase(); return words.every((w) => s.includes(w)); };
  return [...mine.filter(hit), ...STAPLES.filter(hit)];
}

// ---------- barcode scanning ----------
const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];
let detector = null;
export async function getDetector() {
  if (detector) return detector;
  if ('BarcodeDetector' in window) {
    try {
      const ok = await window.BarcodeDetector.getSupportedFormats();
      if (ok.includes('ean_13')) return (detector = new window.BarcodeDetector({ formats: FORMATS }));
    } catch { /* fall through */ }
  }
  // iPhone / desktop: a small open-source scanner (ZXing) loaded the first time you scan.
  const m = await import('https://cdn.jsdelivr.net/npm/barcode-detector@2/dist/es/pure.min.js');
  return (detector = new m.BarcodeDetector({ formats: FORMATS }));
}

// ---------- reading a nutrition label ----------
let ocr = null;
async function ocrWorker(onProgress) {
  if (ocr) return ocr;
  const m = await import('./ocr/tesseract.esm.min.js');
  const createWorker = m.createWorker || m.default?.createWorker;
  const base = new URL('ocr/', document.baseURI).href;
  ocr = await createWorker('eng', 1, {
    workerPath: base + 'worker.min.js', corePath: base, langPath: base.replace(/\/$/, ''),
    gzip: true, cacheMethod: 'none', workerBlobURL: false,
    logger: (e) => onProgress?.(e),
  });
  return ocr;
}

// Shrink + grey + boost contrast: phone photos are huge and OCR likes clean black-on-white.
async function prepImage(file) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  const g = c.getContext('2d');
  g.drawImage(bmp, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height), px = d.data;
  for (let i = 0; i < px.length; i += 4) {
    const y = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
    const v = Math.max(0, Math.min(255, (y - 128) * 1.6 + 128));
    px[i] = px[i + 1] = px[i + 2] = v;
  }
  g.putImageData(d, 0, 0);
  return c;
}

export async function readLabelText(file, onProgress) {
  const w = await ocrWorker(onProgress);
  const { data } = await w.recognize(await prepImage(file));
  return data.text || '';
}

export function parseLabel(raw) {
  // common OCR slips: O for 0, l/I for 1 next to digits
  const t = raw.replace(/\r/g, '').replace(/(\d)[oO]/g, '$10').replace(/[oO](\d)/g, '0$1').replace(/(\d)[lI]/g, '$11');
  const num = (re) => { const m = t.match(re); return m ? parseFloat(m[1].replace(',', '.')) : null; };
  const G = '(\\d{1,3}(?:[.,]\\d)?)\\s*g';
  const out = {
    kcal: num(/calories[^\d\n]{0,12}(\d{1,4})/i) ?? num(/(\d{2,4})\s*k?cal/i),
    f: num(new RegExp(`total\\s*fat[^\\d\\n]{0,6}${G}`, 'i')) ?? num(new RegExp(`\\bfat[^\\d\\n]{0,6}${G}`, 'i')),
    sat: num(new RegExp(`saturated(?:\\s*fat)?[^\\d\\n]{0,6}${G}`, 'i')),
    sodium: num(/sodium[^\d\n]{0,6}(\d{1,4})\s*mg/i),
    c: num(new RegExp(`(?:total\\s*)?carb\\w*\\.?[^\\d\\n]{0,8}${G}`, 'i')),
    fiber: num(new RegExp(`fib(?:er|re)[^\\d\\n]{0,6}${G}`, 'i')),
    sugar: num(new RegExp(`(?:total\\s*)?sugars?[^\\d\\n]{0,6}${G}`, 'i')),
    p: num(new RegExp(`protein[^\\d\\n]{0,6}${G}`, 'i')),
  };
  const sm = t.match(/serving\s*size[:\s]*([^\n]{1,40})/i);
  const unit = sm ? sm[1].trim() : '';
  const gm = unit.match(/\(?(\d{1,4})\s*g\)?/i);
  if (out.kcal == null && out.p != null && out.c != null && out.f != null) out.kcal = Math.round(out.p * 4 + out.c * 4 + out.f * 9);
  const found = Object.values(out).filter((v) => v != null).length;
  return { n: out, unit, grams: gm ? +gm[1] : null, found };
}

// ---------- targets ----------
export function foodTargets(cals, protein, fat, carbs) {
  return { kcal: cals, p: protein, c: carbs, f: fat, fiber: Math.round((cals / 1000) * 14), sugar: Math.round((cals * 0.1) / 4), sodium: 2300 };
}
