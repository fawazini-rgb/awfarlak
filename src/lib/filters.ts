// Search filters built from the results themselves (Fawaz 2026-12-21: "Tide" needs brand, size and type filters).
// Same as normalize() in search.ts (kept here so this file has no runtime imports, like the other lib files tests load).
const normalize = (s: string) => s.toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\u064B-\u0652\u0640]/g, '').replace(/\s+/g, ' ').trim();

// Brand names for the brand filter, shown in English (Fawaz 2026-12-22: "أعد تسمية جميع الماركات باسمائها الانجليزية").
// Each entry: the English name, then the Arabic spellings stores use, written already normalized (ا not أ/إ/آ,
// ه not ة, ي not ى, ف not ڤ, no diacritics). Only brands listed here, or names that start with a Latin
// brand word, appear in the filter: a first Arabic word is often a product ("سمك", "هاتف"), not a brand.
const BRANDS: [string, ...string[]][] = [
  // Dairy, juice, water
  ['Almarai', 'المراعي'], ['Nadec', 'نادك'], ['KDD', 'كي دي دي'], ['KDCow', 'كي دي كاو'], ['Nada', 'ندي'], ['Awal', 'اوال'],
  ['Activia', 'اكتيفيا'], ['Puck', 'بوك'], ['Président', 'بريزيدن', 'بريزيدنت'], ['Kraft', 'كرافت'], ['Pinar', 'بينار'],
  ['Baladna', 'بلدنا'], ['Baladi', 'بلدي'], ['Al Safi', 'الصافي'], ['Yasmin Farms', 'مزارع ياسمين'], ['Danette', 'دانيت'],
  ['Al Rawdatain', 'روضتين'], ['Aquafina', 'اكوافينا'], ['Aqua Cool', 'اكوا كول'], ['Abraaj', 'ابراج'], ['Al Ain', 'العين'],
  ['Nestlé', 'نستله'], ['Rani', 'راني'], ['Sunkist', 'سانكيست'], ['Suntop', 'سن توب'], ['Tang', 'تانج'], ['Vimto', 'فيمتو'],
  ['Coca-Cola', 'كوكا كولا', 'كوكاكولا'], ['Pepsi', 'بيبسي'], ['7UP', 'سفن اب'], ['Fanta', 'فانتا'], ['Barbican', 'بربيكان'],
  ['Lipton', 'ليبتون'], ['Twinings', 'تويننجز'], ['Rabea', 'ربيع'], ['Alwazzan', 'الوزان'], ['Al Ghazal', 'الغزال'],
  ['Nescafé', 'نسكافيه'], ['Starbucks', 'ستاربكس'], ['Al Rifai', 'الرفاعي'], ['Mokate', 'موكاتي'], ['Ali Café', 'علي كافيه'],
  ['Al Ameed', 'العميد'], ['Monin', 'مونين'], ['Al Barakah Dates', 'تمور البركه'],
  // Food
  ['Americana', 'امريكانا'], ['Sadia', 'ساديا'], ['Seara', 'سيارا'], ['Al Youm', 'اليوم'], ['Royal', 'رويال'],
  ['Al Kabeer', 'الكبير'], ['Al Islami', 'الاسلامي'], ['Doux', 'دوكس'], ['Tanmiah', 'تنميه'], ['Foodies', 'فوديز'],
  ['City Farm', 'سيتي فارم'], ['Farm Fresh', 'فارم فريش'], ['Waitrose', 'ويتروز'], ['Al Alali', 'العلالي'], ['Nature Land', 'ارض الطبيعه'],
  ['Majdi', 'مجدي'], ['Bayara', 'بايارا'], ['Baarakah', 'بياره'], ['Heinz', 'هاينز'], ['Maggi', 'ماجي'], ['Knorr', 'كنور'],
  ['Tiffany', 'تيفاني'], ['Kitco', 'كتكو', 'كيتكو'], ['Lusine', 'لوزين'], ['Al Faisal', 'الفيصل'], ['Nabil', 'نبيل'],
  ['Al Sunbulah', 'السنبله'], ['Kuwait Flour Mills', 'المطاحن', 'شركه المطاحن'], ['Al Wadi Al Akhdar', 'الوادي الاخضر'],
  ['Ahlia', 'اهليه'], ['Al Saidawi', 'الصيداوي'], ['Mehran', 'مهران'], ['Eastern', 'ايسترن'], ['Haldiram', 'هالديرام'],
  ['Indomie', 'اندومي'], ['Luna', 'لونا'], ['Arzco', 'ارزكو'], ['Afia', 'عافيه'], ['Mazola', 'مازولا'], ['Wara', 'واره'],
  ['Saja', 'سجا'], ['Golden Shine', 'جولدن شاين'], ['American Garden', 'امريكان جاردن', 'اميريكان جاردن'], ['Delicio', 'ديليسيو'],
  ['California Garden', 'حدائق كاليفورنيا'], ['Mima Gardens', 'ميما جاردنز'], ['Organic Larder', 'اورجانيك لاردر'],
  ['Bob\'s Red Mill', 'بوبز رد ميل'], ['Ilios', 'ايليوس'], ['Libby\'s', 'ليبيز'], ['Al Douri', 'الدوري'], ['Mondo', 'موندو'],
  ['Harvest', 'هارفست'], ['Dana', 'دانه'], ['Amina', 'امينه'], ['Maida', 'مائده'], ['Diamond', 'دايموند'], ['Hero', 'هيرو'],
  ['St Dalfour', 'سان دالفور'], ['Nutella', 'نوتيلا'], ['Lotus', 'لوتس'], ['Pure Foods', 'بيور فودز'], ['McCain', 'ماكين'],
  ['Al Kafeel', 'الكفيل'], ['Yamama', 'يمامه'], ['Bonato', 'بوناتو'], ['Panzani', 'بانزاني'], ['Barilla', 'باريلا'],
  ['Betty Crocker', 'بيتي كروكر'], ['Kellogg\'s', 'كيلوجز'], ['Nestlé Fitness', 'فيتنس'], ['Quaker', 'كويكر'],
  ['Weetabix', 'ويتابيكس'], ['Crystal', 'كريستال'], ['Alpro', 'البرو'], ['Halabi', 'حلبي'], ['Al Ruwaid', 'العويد'],
  ['Al Bariah', 'البريه'], ['Miracle Honey', 'معجزه'], ['Langnese', 'لانجنيز'], ['Al Karamah', 'الكرامه'],
  ['Mr Bite', 'مستر بايت'], ['Al Mawashi', 'المواشي'], ['Delifresh', 'ديلي فريش'], ['Nice', 'نايس'],
  // Snacks, sweets
  ['Cadbury', 'كادبوري'], ['Galaxy', 'جالكسي'], ['Kinder', 'كيندر'], ['Lindt', 'ليندت'], ['Godiva', 'جوديفا'], ['Hershey\'s', 'هيرشيز'],
  ['KitKat', 'كيت كات'], ['Snickers', 'سنيكرز'], ['Twix', 'تويكس'], ['Maltesers', 'مالتيزرز'], ['Mars', 'مارس'], ['Bounty', 'باونتي'],
  ['Oreo', 'اوريو'], ['Ülker', 'اولكر'], ['Loacker', 'لواكر', 'لوكر'], ['McVitie\'s', 'ماكفيتيز'], ['Britannia', 'بريتانيا'],
  ['Lay\'s', 'ليز'], ['Pringles', 'برينجلز'], ['Doritos', 'دوريتوس'], ['Cheetos', 'شيتوس'], ['Hectors', 'هيكترز'],
  ['Corny', 'كورني'], ['Haribo', 'هاريبو'], ['Skittles', 'سكيتلز'], ['Mentos', 'منتوس'], ['Chupa Chups', 'تشوبا تشوبس'],
  ['Jelly Belly', 'جيلي بيلي'], ['Rocco', 'روكو'], ['Raco', 'راكو'], ['Best', 'بيست', 'بست'], ['Julie\'s', 'جوليز'],
  ['Sara Cake', 'سارا كيك'], ['Wooden Bakery', 'وودن بيكري'], ['Baker Street', 'بيكر ستريت'], ['Mrouj', 'مروج'],
  ['Fabione', 'فابيون'], ['London Dairy', 'لندن ديري'], ['Magnum', 'ماجنوم'], ['Abu Kass', 'ابو كاس'], ['Freshly', 'فريشلي'],
  ['Hilwa', 'حلوه'], ['Pepperidge Farm', 'بيبريدج فارم'], ['Quest', 'كويست'], ['Bobbin', 'بوبينز'], ['Holly', 'هولي'],
  // Cleaning, paper
  ['Tide', 'تايد'], ['Ariel', 'اريال'], ['Persil', 'برسيل'], ['Omo', 'اومو'], ['Downy', 'داوني'], ['Comfort', 'كومفورت'],
  ['Fairy', 'فيري'], ['Lux', 'لوكس'], ['Dettol', 'ديتول'], ['Clorox', 'كلوركس'], ['Harpic', 'هاربيك'], ['Duck', 'داك'],
  ['Jif', 'جف'], ['Mr Muscle', 'مستر مسل'], ['Pledge', 'بليدج'], ['Glade', 'جليد'], ['Air Wick', 'اير ويك'], ['Febreze', 'فبريز'],
  ['Al Emlaq', 'العملاق'], ['Bahar', 'بحر'], ['Zainah', 'زينه'], ['Green Forest', 'جرين فورست'], ['Quick', 'كويك'],
  ['Fine', 'فاين'], ['Kleenex', 'كلينكس'], ['Sanita', 'سانيتا'], ['Kuwaitna', 'كويتنا'], ['Quality', 'كواليتي'],
  ['Oxy', 'اوكسي'], ['Fino', 'فينو'], ['Scotch-Brite', 'سكوتش برايت'], ['Vileda', 'فيليدا'], ['Marvel', 'مارفل'],
  ['Pyrex', 'بايركس'], ['Luminarc', 'لومينارك'], ['Tescoma', 'تيسكوما'], ['Tefal', 'تيفال'], ['Korkmaz', 'كوركماز'],
  ['Prestige', 'بريستيج'], ['Pioneer', 'بايونير'], ['Bubbles', 'ببلز'],
  // Personal care, health, baby
  ['Nivea', 'نيفيا'], ['Johnson\'s', 'جونسون', 'جونسونز'], ['Garnier', 'غارنييه', 'جارنييه'], ['L\'Oréal', 'لوريال', 'لوريال باريس'],
  ['Dove', 'دوف'], ['Gillette', 'جيليت'], ['Colgate', 'كولجيت'], ['Dabur', 'دابر'], ['Sensodyne', 'سنسوداين'], ['Oral-B', 'اورال بي'],
  ['Listerine', 'ليسترين'], ['Signal', 'سيجنال'], ['Pantene', 'بانتين'], ['Head & Shoulders', 'هيد اند شولدرز'], ['Sunsilk', 'صانسيلك'],
  ['Vatika', 'فاتيكا'], ['Parachute', 'باراشوت'], ['Vaseline', 'فازلين'], ['Rexona', 'ريكسونا'], ['Always', 'اولويز'],
  ['Private', 'برايفت'], ['Carefree', 'كيرفري'], ['Pampers', 'بامبرز'], ['Huggies', 'هاجيز'], ['Libero', 'ليبيرو'],
  ['Molfix', 'مولفكس'], ['BabyJoy', 'بيبي جوي'], ['Pigeon', 'بيجون'], ['Sebamed', 'سيباميد'], ['Mustela', 'موستيلا'],
  ['Darlings', 'دارلينغز'], ['Cerelac', 'سيريلاك'], ['Gerber', 'جربر'], ['Aptamil', 'ابتاميل'], ['Similac', 'سيميلاك'],
  ['Himalaya', 'هيمالايا'], ['Bioderma', 'بيوديرما'], ['La Roche-Posay', 'لاروش بوزيه'], ['Cetaphil', 'سيتافيل'], ['Eucerin', 'يوسيرين'],
  ['Neutrogena', 'نيتروجينا'], ['Aveeno', 'افينو'], ['Avène', 'افين'], ['Isdin', 'ايسدين'], ['SVR', 'اس في ار'], ['Novaclear', 'نوفاكلير'],
  ['Medicube', 'ميديكوب'], ['Jergens', 'جرجنز'], ['Revitol', 'ريفيتول'], ['Wella', 'ويلا'], ['Rimmel', 'ريميل'], ['Bourjois', 'بورجوا', 'بورجواه'],
  ['Essence', 'ايسنس'], ['Durex', 'ديوركس'], ['Septona', 'سيبتونا'], ['Kiehl\'s', 'كيلز'], ['Dr. Beckmann', 'دكتور بيكمان'],
  ['Palmolive', 'بالموليف'], ['Lifebuoy', 'لايفبوي'], ['Axe', 'اكس'], ['Hask', 'هاسك'], ['Cantu', 'كانتو'], ['Mumzworld', 'ممزورلد'],
  // Pets
  ['Whiskas', 'ويسكاس'], ['Pedigree', 'بيديجري'], ['Felix', 'فيلكس'], ['Royal Canin', 'رويال كانين'], ['Purina', 'بيورينا'],
  // Toys, books, home goods
  ['Hasbro', 'هاسبرو'], ['Disney', 'ديزني'], ['Intex', 'انتكس', 'ماركه انتكس'], ['Crayola', 'كرايولا', 'ماركه كرايولا'], ['Mattel', 'ماتيل'],
  ['LEGO', 'ليغو', 'ليجو'], ['Simba', 'سمبا'], ['Banbao', 'بانباو'], ['Usborne', 'كتب اسبورن'], ['Oxford', 'كتب اكسفورد'], ['Igloo Books', 'كتب ايغلو'],
  ['Into Home', 'انتو', 'انتو هوم', 'انتوهوم'], ['Otantik', 'اوتانيك'], ['Wansa', 'ونسا'], ['Sanford', 'سانفورد'], ['Geepas', 'جيباس'],
  ['Primera', 'بريميرا'], ['Philips', 'فيليبس'], ['Samsung', 'سامسونج'], ['Apple', 'ابل'], ['Hitachi', 'هيتاشي'], ['LG', 'ال جي'],
  ['Sony', 'سوني'], ['Huawei', 'هواوي'], ['Xiaomi', 'شاومي'], ['Lenovo', 'لينوفو'], ['HP', 'اتش بي'], ['Dell', 'ديل'],
  ['Kenwood', 'كينوود'], ['Moulinex', 'مولينكس'], ['Braun', 'براون'], ['Panasonic', 'باناسونيك'], ['Toshiba', 'توشيبا'],
  ['Mobile 2000', 'موبايل ٢٠٠٠'], ['Wahl', 'وال'], ['Remington', 'ريمنجتون'],
];

/** Latin first words that are not brands. */
const LATIN_GENERIC = new Set(['the', 'new', 'pop', 'mini', 'super', 'pro', 'max', 'set', 'pack', 'baby', 'kids', 'usb', 'hd', 'smart', 'wireless']);

const brandKey = (s: string) => s.toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ڤ/g, 'ف').replace(/گ/g, 'ك')
  .replace(/[\u064B-\u0652\u0640]/g, '').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
/** Arabic spelling → English name, longest spellings first so "رويال كانين" wins over "رويال". */
const BRAND_AR: [string, string][] = BRANDS.flatMap(([en, ...ar]) => ar.map((a) => [a, en] as [string, string])).sort((a, b) => b[0].length - a[0].length);
const startsWithWord = (n: string, w: string) => n === w || n.startsWith(w + ' ');
/** Mumzworld puts a slogan before every name: "اشتر بأفضل الأسعار من ممزورلد | سيباميد - …". */
export const stripSlogan = (name: string) => name.replace(/^\s*اشتر[يِ]? بأفضل الأسعار من [^|]*\|\s*/, '');

/**
 * Brand, in English: a known brand at the start of the name, or after "من" / "من ماركة" ("… من تايد"),
 * else a Latin first word ("Samsung Galaxy …" → "Samsung"). Unknown Arabic words give no brand.
 */
export function brandOf(name: string): string | null {
  const n = brandKey(stripSlogan(name));
  for (const [ar, en] of BRAND_AR) if (startsWithWord(n, ar)) return en;
  const tail = / من (?:ماركه |علامه )?(.+)$/u.exec(n)?.[1];
  if (tail) for (const [ar, en] of BRAND_AR) if (startsWithWord(tail, ar) || startsWithWord(tail, 'ال' + ar)) return en;
  const first = /^[a-z][a-z0-9&'.-]+/.exec(n)?.[0];
  if (first && first.length >= 2 && !LATIN_GENERIC.has(first)) {
    const known = BRANDS.find(([en]) => en.toLowerCase() === first);
    return known ? known[0] : first.length <= 3 ? first.toUpperCase() : first[0].toUpperCase() + first.slice(1);
  }
  return null;
}

const UNIT_AR: Record<string, string> = { kg: 'كجم', L: 'لتر', pc: 'حبة' };

/** Size from the product's match key ("1.8Lx2" → "1.8 لتر × 2"); none when only "1 piece" is known. */
export function sizeOf(matchKey: string | null | undefined): { key: string; label: string; order: number } | null {
  const m = /\|([\d.]+)(kg|L|pc)x(\d+)$/.exec(matchKey ?? '');
  if (!m) return null;
  const qty = Number(m[1]), unit = m[2], pack = Number(m[3]);
  if (unit === 'pc' && qty === 1 && pack === 1) return null;
  const q = qty < 1 && unit !== 'pc' ? `${Math.round(qty * 1000)} ${unit === 'kg' ? 'جم' : 'مل'}` : `${+qty.toFixed(3)} ${UNIT_AR[unit]}`;
  // Keyed by what the shopper reads: 0.012 and 0.0121 kg both show «12 جم» and were two chips.
  const label = pack > 1 ? `${q} × ${pack}` : q;
  return { key: label, label, order: qty * pack + (unit === 'pc' ? 1e6 : 0) };
}

/** Product form or type, from words in the name. */
const FORMS: [string, RegExp][] = [
  ['مسحوق / بودرة', /مسحوق|بودره|باودر/],
  ['سائل / جل', /سائل|جل\b|جل |liquid|gel/],
  ['كبسولات', /كبسول|بودز|pods/],
  ['أقراص', /اقراص|قرص|tablets/],
  ['بخاخ', /بخاخ|سبراي|spray/],
  ['كريم / لوشن', /كريم|لوشن|cream|lotion/],
  ['مناديل', /مناديل|wipes/],
  ['شامبو', /شامبو|shampoo/],
  ['صابون', /صابون|soap/],
];
export function formOf(name: string): string | null {
  const n = normalize(name);
  return FORMS.find(([, re]) => re.test(n))?.[0] ?? null;
}

/** Does every query word start a word of the name (so "تايد" does not find "بيبتايد")? Prefixes ال/و/ب/ل are allowed. */
export function wordStartMatch(name: string, words: string[]): boolean {
  const tokens = normalize(name).replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/);
  return words.every((w) => tokens.some((t) => t.startsWith(w) || /^(ال|و|ب|ل|وال|بال|لل)/.test(t) && t.replace(/^(وال|بال|ال|لل|و|ب|ل)/, '').startsWith(w)));
}

export type Facet = { key: string; label: string; count: number };

/** Values found at least `min` times, most common first (sizes: smallest first). */
export function facet<T>(rows: T[], get: (r: T) => { key: string; label: string; order?: number } | null, min = 1, max = 14): Facet[] {
  const m = new Map<string, Facet & { order: number }>();
  for (const r of rows) {
    const v = get(r);
    if (!v) continue;
    const f = m.get(v.key) ?? { key: v.key, label: v.label, count: 0, order: v.order ?? 0 };
    f.count++;
    m.set(v.key, f);
  }
  const list = [...m.values()].filter((f) => f.count >= min);
  const sized = list.some((f) => f.order);
  return list.sort((a, b) => (sized ? a.order - b.order : b.count - a.count)).slice(0, max);
}
