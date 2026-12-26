// Shared helpers for the price collector: polite fetching, robots.txt, size parsing.

export const USER_AGENT = 'AwfrlkomBot/0.1 (+https://github.com/fawazini-rgb/awfarlak; Kuwait price comparison)';
const DELAY_MS = Number(process.env.COLLECT_DELAY_MS ?? 2000);

export type Item = {
  name: string;
  url: string;
  price: number;
  old_price?: number | null;
  qty: number;
  pack_count: number;
  unit: 'kg' | 'L' | 'pc';
  category: string;
  image?: string | null;
  in_stock: boolean;
  external_id?: string | null;
  /** Barcode (EAN/UPC), when the store publishes it: the surest way to join the same product across stores. */
  gtin?: string | null;
  match_key: string;
  /** Offers from Instagram posts: the start day the post states, and the day it was posted (YYYY-MM-DD). */
  valid_from?: string | null;
  posted_on?: string | null;
};

/** EAN-8/13 form of a barcode, or null: UPC-12 gets a leading 0, a GTIN-14 starting with 0 loses it. */
export function normalizeGtin(raw: unknown): string | null {
  let d = String(raw ?? '').replace(/\D/g, '');
  if (d.length === 12) d = '0' + d;
  if (d.length === 14 && d.startsWith('0')) d = d.slice(1);
  if (d.length !== 8 && d.length !== 13) return null;
  if (/^0+$/.test(d)) return null;
  // check digit
  const digits = [...d].map(Number);
  const check = digits.pop()!;
  const sum = digits.reverse().reduce((a, n, i) => a + n * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check ? d : null;
}

// ───────────── robots.txt (the "*" group; longest match wins) ─────────────
const robotsCache = new Map<string, { allow: string[]; disallow: string[] }>();

export function parseRobots(txt: string): { allow: string[]; disallow: string[] } {
  const allow: string[] = [];
  const disallow: string[] = [];
  let inStar = false;
  let sawRule = false;
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim();
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const val = m[2].trim();
    if (key === 'user-agent') {
      if (sawRule) inStar = false;
      sawRule = false;
      if (val === '*') inStar = true;
    } else if (key === 'allow' || key === 'disallow') {
      sawRule = true;
      if (!inStar || !val) continue;
      (key === 'allow' ? allow : disallow).push(val);
    }
  }
  return { allow, disallow };
}

function ruleMatches(rule: string, path: string): boolean {
  const re = new RegExp('^' + rule.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$'));
  return re.test(path);
}

export function isAllowed(rules: { allow: string[]; disallow: string[] }, path: string): boolean {
  const best = (list: string[]) => Math.max(-1, ...list.filter((r) => ruleMatches(r, path)).map((r) => r.length));
  const a = best(rules.allow);
  const d = best(rules.disallow);
  return d < 0 || a >= d;
}

async function robotsFor(origin: string) {
  if (!robotsCache.has(origin)) {
    const res = await fetch(origin + '/robots.txt', { headers: { 'user-agent': USER_AGENT } });
    // No robots.txt means everything is allowed; any other failure means stay out.
    const rules = res.status === 404 ? { allow: [], disallow: [] } : res.ok ? parseRobots(await res.text()) : { allow: [], disallow: ['/'] };
    robotsCache.set(origin, rules);
  }
  return robotsCache.get(origin)!;
}

let last = 0;
let badStatus = 0;
let lastStatus = 0;
/** HTTP status of the last page politeGet read (0 = not read: robots.txt or network). */
export const lastGetStatus = () => lastStatus;
/** Fetch a page only if robots.txt allows it, one request every DELAY_MS, no evasion. */
export async function politeGet(url: string): Promise<string | null> {
  const u = new URL(url);
  lastStatus = 0;
  const rules = await robotsFor(u.origin);
  if (!isAllowed(rules, u.pathname + u.search)) {
    console.log('robots.txt disallows', url);
    return null;
  }
  const wait = last + DELAY_MS - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  last = Date.now();
  const res = await fetch(url, { headers: { 'user-agent': USER_AGENT, 'accept-language': 'ar' } });
  lastStatus = res.status;
  if (res.status === 403 || res.status === 429) throw new Error(`blocked (${res.status}) at ${url}: stopping this store`);
  if (!res.ok) {
    if (++badStatus <= 3) console.log(`HTTP ${res.status} at ${url}`);
    return null;
  }
  return res.text();
}

/**
 * A sitemap a site's own robots.txt names (its "Sitemap:" line), kept on another host such as a CDN whose
 * robots.txt is not readable (Ana Ninja: web-assets.ananinja.com answers 403). The site publishes it for
 * crawlers, so it is read, slowly; the product pages it lists still go through politeGet and the site's
 * robots.txt. Gzipped sitemaps (.xml.gz) are unpacked.
 */
export async function declaredSitemapGet(url: string, declaredBy: string, index: string): Promise<string | null> {
  const robots = await fetch(declaredBy + '/robots.txt', { headers: { 'user-agent': USER_AGENT } }).then((r) => (r.ok ? r.text() : ''));
  if (!robots.split(/\r?\n/).some((l) => /^sitemap:/i.test(l.trim()) && l.split(/:(.*)/s)[1].trim() === index)) {
    console.log(`${declaredBy}/robots.txt does not name ${index}: not read`);
    return null;
  }
  const wait = last + DELAY_MS - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  last = Date.now();
  const res = await fetch(url, { headers: { 'user-agent': USER_AGENT } });
  if (!res.ok) { console.log(`HTTP ${res.status} at ${url}`); return null; }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf[0] === 0x1f && buf[1] === 0x8b) {
    const { gunzipSync } = await import('node:zlib');
    return gunzipSync(buf).toString('utf8');
  }
  return buf.toString('utf8');
}

// ───────────── Text helpers ─────────────
export function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ').trim();
}

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
export const westernDigits = (s: string) => s.replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d))).replace(/٫/g, '.');

const UNITS: [RegExp, 'kg' | 'L', number][] = [
  [/^(مل|ملل|ملي|ml|mls)$/i, 'L', 0.001],
  [/^(لتر|ل|لتر\.|l|ltr|liter|litre|lt)$/i, 'L', 1],
  [/^(غ|غم|غرام|جم|جرام|g|gm|gr|grams?)$/i, 'kg', 0.001],
  [/^(كغ|كجم|كيلو|كيلوغرام|kg|kgs|kilo)$/i, 'kg', 1],
];
const PIECES = /(\d+)\s*(حبة|حبه|حبات|قطعة|قطعه|قطع|pcs|pc|pieces?|رول|رولات|منديل|كيس|اكياس|أكياس)/i;

/** Read size and pack from a product name: "مياه 12 × 330 مل", "Rice 5kg", "مناديل 5 حبات". */
const DEVICE = /هاتف|جوال|ايفون|آيفون|iphone|galaxy|جالكسي|لابتوب|laptop|تابلت|tablet|ايباد|ipad|تلفزيون|شاشة|سماعة|ساعة ذكية|\b\d+\s*(gb|tb|mah|w|hz)\b|جيجا|واط|بوصة|ميجا|5g|4g/i;

const DIAPER = /حفاض|شورت [اأ]طفال|diaper|nappies|nappy|بانتس|بجامة|pants/i;

// Litres that are a capacity (bin bags, fridges, cool boxes), where a big number is real.
const CAPACITY = /كيس|أكياس|اكياس|ثلاج|فريزر|فرن|خزان|براد|حافظ|صندوق|حقيبة|شنطة|bags?\b|fridge|refrigerator|freezer|oven|cooler|box|tank/i;

// "شاي 100 كيس 200 جم", "برجر 24 قطعة 1344 جم": the weight is the whole box's, not each piece's. Reading it as
// 100 × 200 g made 20 kg of tea (data audit 2026-12-24). The weight one piece would have tells which it is:
// [product, lightest and heaviest piece in grams, smallest box weight].
const PIECE_WEIGHT: [RegExp, number, number, number][] = [
  [/كبسول|capsule/i, 4, 14, 30],
  [/شاي|شاى|\btea\b/i, 1, 4, 18],
  [/علك|\bgum\b/i, 0.8, 3.5, 20],
  [/برجر|برغر|burger/i, 40, 200, 160],
  [/خبز|صمون|تورتيلا|لفائف|كرواسون|bread|tortilla|\bbuns?\b/i, 20, 120, 80],
  [/مثلثات|مربعات|triangles|squares/i, 11, 25, 60],
  [/نقانق|سجق|هوت دوج|ناجت|ناغت|كباب|كفت|اصابع|أصابع|روبيان|سمك|فيليه|ستربس|sausage|nugget|kebab|shrimp|fillet/i, 8, 150, 150],
];
type Size = { qty: number; pack: number; unit: 'kg' | 'L' | 'pc' };
function wholeBox(name: string, s: Size, price?: number): Size {
  if (s.unit !== 'kg' || s.pack < 4) return s;
  const g = s.qty * 1000, each = g / s.pack;
  // Instant karak sachets really are 20 g each.
  const rule = /كرك|karak|3 في 1|3 ?[x×] ?1|سريع/i.test(name) ? undefined : PIECE_WEIGHT.find(([re]) => re.test(name));
  // Four or five packs of sausages or cheese triangles are packs, not pieces.
  const packs = s.pack < 6 && /نقانق|مثلثات|sausage|triangles/i.test(name);
  if (rule && !packs && each >= rule[1] && each <= rule[2] && g >= rule[3]) return { ...s, qty: +(s.qty / s.pack).toFixed(4) };
  // Under 0.200 a kilo is no real price for packaged food: "تونة 48x160 جم" at 0.495 is one can out of a carton,
  // "بسكويت 12 قطعة 540 جم" at 0.485 one 540 g box. Either way the buyer gets that weight once.
  // Bread, flour, sugar and salt can truly cost that little.
  if (price && price / (s.qty * s.pack) < 0.2 && !/خبز|طحين|دقيق|ملح|سكر|ثلج|فحم|رمل|قمام|المنيوم|ألمنيوم|قطن|كعك عربي|bread|flour|salt|sugar|\bice\b|charcoal|foil|bags/i.test(name))
    return { ...s, pack: 1 };
  // Chocolate, cheese, gum and breaded or minced meat never cost under 0.900 a kilo: "فيريرو روشيه 30 قطعة - 375 جم" at
  // 3.995 is one 375 g box, not 30 of them (audit 2026-12-25).
  if (price && price / (s.qty * s.pack) < 0.9 && /شوكولا|شوكلات|شوكلا|فيريرو|كيندر|كندر|رافايلو|توفيفي|جبن|علك|مصاص|ناجت|كباب|كبة|كبّة|روبيان|برجر|chocolate|cheese|\bgum\b|burger|nugget/i.test(name)
      && !/حليب شوكولا|بسكو|مشروب|خبز|drink|\bbuns?\b|bread/i.test(name))
    return { ...s, pack: 1 };
  return s;
}
// "برتقال لبناني 1 جم" at 2.230 is a kilo: nobody sells fresh produce or a cheese tub under 6 g.
const KILO_TYPO = /برتقال|عنب|بطاط|عرموط|كمثر|تفاح|طماطم|خيار|بصل|موز|ليمون|جبن|لبن|orange|grape|potato|apple|tomato|onion|cheese/i;
const NOT_KILO = /مجفف|زعفران|كبسول|أقراص|اقراص|بهار|بودر|شيبس|نكه|بذور|dried|powder|seeds/i;

export function parseSize(name: string, price?: number): { qty: number; pack: number; unit: 'kg' | 'L' | 'pc' } {
  const p = parsePack(name);
  if (p.unit === 'kg' && p.pack === 1 && p.qty >= 0.001 && p.qty < 0.006 && KILO_TYPO.test(name) && !NOT_KILO.test(name))
    return { ...p, qty: +(p.qty * 1000).toFixed(4) };
  return wholeBox(name, p, price);
}

function parsePack(name: string): { qty: number; pack: number; unit: 'kg' | 'L' | 'pc' } {
  const s0 = parseOne(name);
  // "حليب 250 لتر", "تراب القطط 700 كجم", "ميزان 180 كجم": a typo for ml/g or a weight limit. No grocery
  // pack is over 30 kg or 30 L, so such a size is not trusted: the item counts as pieces.
  const s = s0.unit !== 'pc' && s0.qty > 30 && !CAPACITY.test(name) ? { qty: 1, pack: s0.pack, unit: 'pc' as const } : s0;
  if (s.unit === 'pc') return s;
  // Bundles of cartons: "20 × 200 مل - 20 كرتون", "24 × 500 مل (3 + 1 مجانًا)"
  const n = westernDigits(name);
  const cartons = n.match(/(\d+)\s*(?:كراتين|كرتونة|كرتون|cartons?|ctns?)(?![a-z])/i);
  const free = n.match(/\(\s*(\d+)\s*\+\s*(\d+)\s*(?:مجانا|مجانًا|مجاني|free)\s*\)/i) ?? n.match(/(\d+)\s*\+\s*(\d+)\s*(?:مجانا|مجانًا|مجاني|free)\s*$/i);
  const times = cartons ? Number(cartons[1]) : free ? Number(free[1]) + Number(free[2]) : 1;
  // Only when the count comes after the pack ("12 × 200 مل (20 كرتون)"); "10 كرتون - 120 × 200 مل" already gives the total.
  const at = (cartons ?? free)?.index ?? -1;
  const x = n.search(/[×xX*]\s*\d/);
  return times > 1 && times <= 50 && s.pack > 1 && s.pack <= 48 && x >= 0 && at > x ? { ...s, pack: s.pack * times } : s;
}

function parseOne(name: string): { qty: number; pack: number; unit: 'kg' | 'L' | 'pc' } {
  // "٢،٢٥ كيلو" is 2.25 kg and "1,500 جم" is 1500 g, but "3 في 1، 900 مل" is two numbers (a space after the comma).
  const n = westernDigits(name)
    .replace(/(\d)[،,](\d{3})(?!\d)/g, '$1$2')
    .replace(/(\d)[،,](\d)/g, '$1.$2')
    .replace(/[،,]/g, ' ')
    // Al-Nader and City Hyper: "1.250 مل" is 1,250 ml, and "بيبسي 1.25ml", "دجاج كامل 1.3 جم" are litres and kilos
    // (a drink or a chicken under 5 ml or 5 g does not exist).
    .replace(/(?<![\d.])([1-9]\d?)\.(\d{3})(?=\s*(?:مل|ملل|ml|جم|غم|غ|جرام|غرام|g|gm)(?![\p{L}]))/giu, '$1$2')
    .replace(/(?<![\d.])([1-4]\.\d{1,2})\s*(?:مل|ml)(?![\p{L}])/giu, (m, v) => (/غازي|بيبسي|كولا|عصير|حليب|لبن|pepsi|cola|juice|milk/i.test(name) ? `${v} لتر` : m))
    .replace(/(?<![\d.])([1-4]\.\d{1,2})\s*(?:جم|غم|g|gm)(?![\p{L}])/giu, (m, v) => (/دجاج[ةه]? (?:كامل|مجمد)|whole chicken/i.test(name) ? `${v} كجم` : m))
    // "(30-48 كجم)", "18-30 كغ": a body-weight range (pants, diapers, seats), not the pack's weight.
    .replace(/\d+(?:\.\d+)?\s*-\s*\d+(?:\.\d+)?\s*(?:كجم|كغ|كيلو|kg)/gi, ' ');
  // Devices: "5G", "256GB", "100W" are specs, not weights. Each one is a piece.
  if (DEVICE.test(n)) return { qty: 1, pack: 1, unit: 'pc' };
  // Diapers: "مقاس 7 من +17 كجم - 32 حفاضة" — the kilos are the baby's weight; count the diapers.
  if (DIAPER.test(n)) {
    const cnt = n.match(/(\d+)\s*(?:حفاضة|حفاضه|حفاضات|حفاض|قطعة|قطعه|قطع|حبة|حبه|حبات|عددا?|count|pcs|pieces|diapers|nappies|pants)/i);
    return { qty: 1, pack: cnt ? Number(cnt[1]) : 1, unit: 'pc' };
  }
  const num = '(\\d+(?:\\.\\d+)?)';
  const unitWord = '([a-zA-Z\\u0600-\\u06FF.]+)';
  const toUnit = (w: string) => UNITS.find(([re]) => re.test(w));

  // "28 + 2 مجانا × 250 مل": a carton of 30 (the free ones count too)
  let m = n.match(new RegExp(`(\\d+)\\s*\\+\\s*(\\d+)\\s*(?:مجانا|مجانًا|مجاني|مجانية|free)?\\s*[×xX*]\\s*${num}\\s*${unitWord}`, 'i'));
  if (m && toUnit(m[4])) {
    const [, unit, f] = toUnit(m[4])!;
    return { qty: +(Number(m[3]) * f).toFixed(4), pack: Number(m[1]) + Number(m[2]), unit };
  }
  // "250X24 مل", "45X2 جم", "51X24 جم": size first, then the count. City Hyper writes it this way (a tight "X");
  // a count-first reading would make 2 g biscuits. "25 × 2 جم" with spaces is 25 tea bags of 2 g.
  m = n.match(new RegExp(`(\\d+(?:\\.\\d+)?)\\s*[×xX*]\\s*(\\d+)\\s*${unitWord}`));
  if (m && toUnit(m[3]) && Number(m[2]) <= 48 && Number(m[1]) > Number(m[2])
      && (Number(m[1]) >= 100 || (toUnit(m[3])![2] === 0.001 && /^[\d.]+[xX]\d+/.test(m[0])))) {
    const [, unit, f] = toUnit(m[3])!;
    // Tea bags: "ليبتون شاي أخضر 32.5X25 جم" is 32.5 g in all, in 25 bags (instant karak sachets are size × count).
    if (/شاي|شاى|tea/i.test(n) && !/كرك|3 في 1|سريع|حليب|لاتيه|karak|latte/i.test(n) && Number(m[1]) < 4 * Number(m[2]))
      return { qty: +((Number(m[1]) / Number(m[2])) * f).toFixed(4), pack: Number(m[2]), unit };
    return { qty: +(Number(m[1]) * f).toFixed(4), pack: Number(m[2]), unit };
  }
  // 12 × 330 مل  |  330 مل × 12
  m = n.match(new RegExp(`(\\d+)\\s*[×xX*]\\s*${num}\\s*${unitWord}`));
  if (m && toUnit(m[3])) {
    const [, unit, f] = toUnit(m[3])!;
    return { qty: +(Number(m[2]) * f).toFixed(4), pack: Number(m[1]), unit };
  }
  m = n.match(new RegExp(`${num}\\s*${unitWord}\\s*[×xX*]\\s*(\\d+)`));
  if (m && toUnit(m[2])) {
    const [, unit, f] = toUnit(m[2])!;
    return { qty: +(Number(m[1]) * f).toFixed(4), pack: Number(m[3]), unit };
  }
  // single size
  for (const mm of n.matchAll(new RegExp(`${num}\\s*${unitWord}`, 'g'))) {
    const u = toUnit(mm[2]);
    if (u) {
      const pk = n.match(PIECES);
      return { qty: +(Number(mm[1]) * u[2]).toFixed(4), pack: pk ? Number(pk[1]) : 1, unit: u[1] };
    }
  }
  if (/للكيلو|بالكيلو|per\s*(kg|kilo)|\/\s*kg/i.test(n)) return { qty: 1, pack: 1, unit: 'kg' }; // sold by the kilo
  const pk = n.match(PIECES);
  return { qty: 1, pack: pk ? Number(pk[1]) : 1, unit: 'pc' };
}

/** Same product across stores → same key: normalized words (sorted) + size. */
export function matchKey(name: string, s: { qty: number; pack: number; unit: string }): string {
  const words = westernDigits(name)
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
    .replace(/[\u064B-\u0652\u0640]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !/^\d/.test(w) && !['من','مع','في','عدد','حبة','حبه','مل','لتر','غم','جم','كجم','كيلو','غرام','ml','kg','pcs','x'].includes(w));
  return [...new Set(words)].sort().join(' ') + `|${s.qty}${s.unit}x${s.pack}`;
}

const CATEGORY_RULES: [RegExp, string][] = [
  [/electronic|mobile|headphone|computer|tv|watch|appliance|charger|heater|fryer|إلكترون|جوال|سماع|شاحن|دفاية|واط|قلاية/i, 'إلكترونيات'],
  [/home|kitchen|outdoor|furniture|table|chair|luggage|منزل|مطبخ|أثاث|طاولة|كرسي|حقيبة|منظم/i, 'منزل وأدوات'],
  [/dairy|eggs|ألبان|حليب|لبن|جبن/i, 'ألبان'],
  [/water|juice|soft-drink|beverage|coffee|tea|مشروب|عصير|ماء|مياه|قهوة|شاي/i, 'مشروبات'],
  [/meat|chicken|لحم|دجاج/i, 'لحوم'],
  [/vegetables|fruits|خضار|فواكه/i, 'خضار وفواكه'],
  [/detergent|cleaning|laundry|paper|tissue|trash|personal-care|oral|bath|hair|skin|منظف|مناديل|صابون/i, 'منظفات وعناية'],
  [/grocer|bakery|canned|cereal|pasta|rice|oil|sugar|spice|honey|snack|chocolate|biscuit|candy|chips|frozen|freezer|noodle|sauce|dates|nuts|baking/i, 'مواد غذائية'],
];
export const mapCategory = (hint: string) => CATEGORY_RULES.find(([re]) => re.test(hint))?.[1] ?? 'أخرى';

export function makeItem(raw: Omit<Item, 'qty' | 'pack_count' | 'unit' | 'match_key'>): Item {
  const parsed = parseSize(raw.name, raw.price);
  // A size of 0 (e.g. "0 g" typos in flyers) breaks the qty > 0 rule; count it as one piece.
  const s = parsed.qty && parsed.qty > 0 ? parsed : { ...parsed, qty: 1, unit: 'pc' as const };
  return { ...raw, qty: s.qty, pack_count: s.pack, unit: s.unit, match_key: matchKey(raw.name, s) };
}
