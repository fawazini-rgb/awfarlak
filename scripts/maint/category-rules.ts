/**
 * Corrections to the Google category Claude gave a product (data audit 2026-12-24).
 *
 * Three kinds of mistake were found among 88,277 in-stock items:
 *  - a whole batch filed under one wrong category (56 shampoos under "Signage", which hid them; 48 pastas, rices and
 *    pulses under "Hot sauce");
 *  - products left at "Food" or "Personal care" though the name says exactly what they are;
 *  - single slips: noodles under hair styling, corn snacks under cat medicine, a power bank under energy drinks.
 *
 * A rule only moves a product when its category is too coarse (an ancestor of the right one), is one of the rule's
 * `from` categories, or is one of the batch mistakes (SUSPECT). Every other filing is left as it is.
 */
export type Rule = { to: number; name: RegExp; not?: RegExp; from?: number[]; /** Only from these: never from a coarser category. */ only?: true };

const SIGNAGE = 976, HOT_SAUCE = 4614;
const SAUCE = /صلص|صوص|دقوس|شطه|شــطه|حار|هوت|معبوج|معجون|تاباسكو|تباسكو|sauce|chil|روستر|سومطره|هلابينو|سيراشا/;

export const norm = (s: string) =>
  s.toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\u064B-\u0652\u0640]/g, '').replace(/\s+/g, ' ').trim();

/** A word that starts here (with or without ال), so "روب" is not found inside "روبيان". */
const w = (words: string, end = false) => `(^|[ (])(ال|بال|وال)?(${words})${end ? '(?=[ ،,.)-]|$)' : ''}`;
const re = (words: string, end = false) => new RegExp(w(words, end));

export const RULES: Rule[] = [
  // Pet food first: its names hold chicken, tuna and milk.
  { to: 3367, name: /(طعام|اكل|غذاء) (رطب |جاف )?(ال|لل)?قطط|ويسكاس|فانسي فيست|من شيبا/, from: [5804, 5805, 5806, 5813, 4628] },
  { to: 3530, name: /(طعام|اكل|غذاء) (رطب |جاف )?(ال|لل)?كلاب|بيديجري/ },
  // Corn snacks named "bliss" and "steaks", found among cat medicine and beef.
  { to: 2392, name: /كتكو (بليس|ستيكس)/, from: [4999, 5002, 4990, 7427, 422] },
  // Batteries sold as "high energy".
  { to: 276, name: /power ?bank|powerbank|handa high energy|باور ?بانك/, from: [5723, 413, 420, 2628], only: true },

  // Hair, before oils and food: "زيت شعر", "ماسك الشعر", "شامبو بالعسل".
  { to: 2814, name: /صبغ(ه|ات) (ال)?شعر|شامبو صبغه|صبغه شامبو|(^| )حناء/, not: /ازال|لدي|معهد|صالون|سشوار/ },
  { to: 543617, name: /شامبو.*\+ ?بلسم/, not: /سجاد|سيار|عباي/ },
  { to: 543615, name: /شامبو|shampoo/, not: /عباي|سجاد|سيار|ملابس|اطفال|للطفل|بيبي|قطط|كلاب|واقي|صبغ|اطقم|استحمام|شاور|بلسم|مقشر/, from: [434] },
  { to: 543616, name: /بلسم (ال)?(شعر|للشعر|هير)|(^| )بلسم .*(هير|شعر)|(الترا|الترادو).*بلسم/, not: /صبغ|شامبو/ },
  { to: 486, name: /زيت.{0,14}(ال|لل)?شعر|ماسك.{0,24}(ال|لل)شعر|زيت شعر|(^| )سدر 200/, not: /ازال|صبغ/ },
  { to: 1901, name: /بخاخ (ال)?شعر|جل (ال)?شعر|كريم تصفيف|بومادا?|كريم سيلك|سيروم.{0,12}(ال|لل)?شعر|كريم ليف ان|تونك شعر/, not: /ازال|حلاق/ },
  { to: 2754, name: /شامبو.{0,6}(ال)?عباي/, from: [2915, 8043, 543615] },
  { to: 1360, name: /معجون.{0,4}(ال)?اسنان|toothpaste/, not: /فرشاه|فرش |مجموعه|علبه|حامل|عصاره|موزع/ },
  { to: 527, name: /فرشاه.{0,16}(ال)?اسنان|toothbrush/, not: /معجون|حامل|غطاء|رؤوس|علبه/ },
  { to: 5821, name: /غسول.{0,30}(المناطق|للمناطق|المنطقه|للمنطقه) (ال)?(حساسه|حميمه)|غسول مهبلي/ },
  { to: 543598, name: /مزيل (ال)?(عرق|تعرق|روائح الجسم)/, not: /ملابس|بقع/ },
  { to: 517, name: /حفاض.*(لكبار|كبار السن|للكبار|للبالغين)|لايفري|تينا (بري|سليب)/, from: [548, 551, 2915, 491, 2387] },
  { to: 551, name: re('حفاضات|حفاض'), not: /كبار|للبالغين|شنطه|حقيبه|سله|علاج|كريم|مفارش|تغيير|شراشف|مرهم|سباحه|بديل/ },
  { to: 624, name: /مناديل.{0,22}(وجه|جيب|للبشره)|محارم وجه/, not: /مبلل|معقم|كحول|مطبخ|مزيل|ازال|مكياج|تنظيف/ },
  { to: 629, name: /مناديل (ال)?(حمام|مراحيض|تواليت)|ورق (ال)?تواليت/, not: /مبلل/, from: [2915, 469, 630] },
  { to: 3208, name: /(صابون|غسول) (سائل )?(ال|لل)?يدين|صابون سائل لليدين/, from: [630], not: /موزع|حامل/ },
  { to: 2387, name: /فوط صحيه/, from: [630], not: /كبار|سلس/ },

  // Noodles and pasta (Donna Chiara was filed under rice, "شعريه" under hair).
  { to: 434, name: new RegExp(`${w('معكرونه|مكرونه|سباغيتي|سباغتي|سباجيتي|اسباجيتي|نودلز|شعيريه|شعريه|اندومي|باستا|رامين')}|بيني ريغاتي|جاردنز فوسيلي`),
    not: /صلص|صوص|شوربه|برغل|تونه|سالاتونا|سلاتونه|حلوي|جيلي|بهارات|توابل|خلطه|علبه|عبوه|وعاء|ماكينه|مجمد|لمعكرون|شيتوس|ماك اند|فريسكا|دجاج مقلي|فول سوداني/, from: [4682, 2915, 1901, 427, 486] },
  { to: 4682, name: re('ارز|رز', true), not: /كعك|كيك|لوح|رقائق|منتفخ|مطحون|مسحوق|طحين|دقيق|خل |حليب|نودلز|زيت|حلو|كبه|كرات|محشي|بتر|كاري|طباخ|وعاء|ورق عنب|وجبه|برياني جاهز|علي الطريقه|سناك|شعيريه|ماسك|شيبس|قالب|بروتين|دجاج|fried/ },
  { to: 4688, name: re('برغل|جريش|هريس'), not: /اطفال|فواكه|تفاح|جزر|موز|كوسا|سيريلاك|دجاج|لحم|اماراتي/ },
  { to: 5796, name: /(^| )(عدس|ترمس|حمص (حب|كامل|جامبو))/, not: /شوربه|كيك|رقائق|شيبس|طحين|معلب/ },
  { to: 2775, name: re('طحين|دقيق', true), not: /بسكويت|كعك|بروتين|ذره|جبن|خبز/ },
  { to: 5778, name: /بان ?كيك.*خلط|خلطه (ال)?بان ?كيك/ },
  { to: 5767, name: /مارشميلو/, from: [HOT_SAUCE], not: /بسكويت|شوكولا/ },
  { to: 2423, name: re('شوربه'), not: /صحن|وعاء|طبق|ملعقه|سلطاني|مغرفه|اطفال/ },
  { to: 2140, name: /(^| )خل (احمر|ابيض|تفاح|التفاح|العنب|طبيعي)/ },
  { to: 499986, name: /بديل عصير ليمون|عصير (ال)?ليمون (ال)?مركز/, from: [2887] },
  { to: 5813, name: re('تونه|تونا|سردين', true), not: /قطط|طازج|سلطه|باستا|سندويش|ساندويتش|بيتزا/ },
  { to: 5759, name: /صلصه.{0,8}(معكرونه|باستا)/ },
  { to: 5798, name: /طماطم (مفرومه|مقطعه|مقشره)/ },
  { to: 503734, name: re('محلي'), not: /كويتي|طازج|خالي|غنم|دجاج|لحم|حليب|سمك|خضار|انتاج|تمر/ },
  { to: 5785, name: re('لبنه', true), not: /خيار|بسكويت|شيبس|سندويش|ساندويتش|فطير|منتفخ|كروا/, from: [1954, 418] },

  // Milk, laban and yoghurt left at "Food" or mixed with each other. Protein and children's milk stay where they are.
  { to: 1954, name: re('روب|زبادي|لبن|عيران', true), not: /مجمد|مثلج|فروزن|بترا|جوز|خيار|حمام|منتفخ|شيبس|بسكويت|كراكر|اطفال|لبن بودره|صلصه|جبن|مايونيز|مكسرات|بروتين|دجاج|لوح|ايس/, from: [418, 428, 413] },
  { to: 418, name: new RegExp(`${w('حليب')}.{0,40}(طازج|طويل|كامل الدسم|قليل الدسم|خالي (من )?(الدسم|اللاكتوز)|فراوله|موز|شوكولا|ورد|زعفران|بروتين|مدعم)|long life.*milk|باور ميلك`),
    not: /مكثف|مبخر|بودره|مجفف|مسحوق|اطفال|رضع|سيميلاك|بيدياشور|قهوه|كافيه|لاتيه|اسبريسو|شوكولات(ه|ة) (بال)?حليب|لوح|بسكويت|ويفر|جوز الهند|لوز|شوفان|صويا|رقائق|حبوب|عصير|لبن |جبن|كيك|بودينغ|كريم|ارز|شاي|صابون|لوشن|شعيريه|نبات/, from: [1868] },
  { to: 1868, name: re('قهوه|نسكافيه|نيسكافيه|كبسولات (قهوه|انتنسو)|كبسولات.*اسبريسو'), not: /بسكويت|كيك|طقم|كوب|اكواب|فنجان|مطحنه|ملعقه|بروتين|باور ميلك|تيراميسو|ايس كريم|شوكولات|مبيض|حليب|مقشر|مزيل|وعاء|ابريق|سخان|فلتر|ماكينه|فستق|تمر|لوح|شاي/ },
  { to: 2073, name: re('شاي', true), not: /بسكويت|كيك|طقم|كوب|اكواب|فنجان|ملعقه|ملاعق|بروتين|مقشر|شجره|زيت|شامبو|كراكر|كعك|وعاء|ابريق|مصفاه|كومبوتشا|شابوره|غسول|قهوه|ليبيك|حليب|combo/ },
  { to: 420, name: /مياه .{0,10}(شرب|للشرب|معدني)|^(\S+ ){0,3}(مياه|ماء) (شرب|معدني|للشرب|خاليه من الصوديوم|قلويه)|drinking water/, not: /مضخه|زجاجه ماء|غاز|فوار|موزع|فلتر|صوص/, from: [415] },
  { to: 5723, name: /مشروب (ال)?طاقه|energy drink|ريد بول/, from: [2628] },

  // Danette puddings sat under sweets, dairy, ice cream and cookies (Danet is also a Turkish cold-meat brand).
  { to: 5743, name: /دانيت/, not: /ديك|رومي|حبش|لحم|سجق|سلامي|جامبون|سبريد/, from: [4748, 6845, 428, 2229, 499991, 5776] },
  { to: 5785, name: /كريمه (ال)?جبن|جبنه كريمي/, not: /ساندو|سندو/, from: [5827, 5786, 5787, 6821] },
  // Snacks, sweets and nuts left at "Food".
  { to: 2229, name: re('بسكويت|كوكيز|ويفر|معمول'), not: /ايس كريم|بروتين|كيك|كيكه|اطفال|كراكر|مملح|بريتزل|اطباق|صينيه|ريتز|خلطه|كونز|كريمه الكوكيز|شوبك|دانيت|حلي / },
  { to: 6192, name: /(^| )(بفك|بوفاك)( |$)|بيوقلز|بيوغلز|كتكو بايتس|كيتكو بايتس/, not: /سفينه|بان ?كيك/, from: [412] },
  { to: 433, name: new RegExp(`${w('فستق|كاجو|لوز|فول سوداني|مكسرات|بذور دوار الشمس|حب (شمسي|اسمر|مصري|رقي)')}.{0,24}(محمص|مملح|مشكل|ني|خام|جم|$)`),
    not: /زبده|حليب|شوكولا|كريم|بسكويت|ويفر|لوح|بروتين|معكرونه|حلاوه|حلوي|كيك|تمر|زيت|صابون|شامبو|ايس|معمول|سبريد|نوجا|بالكيلو|مجفف|كراميل|مشروب|جرانولا|شراب|خلطه|كعك|مهلبيه|كنافه|مكدوس|فطير|تصبيره|سنابس|عجوه|كوب الطاقه/ },
  { to: 6812, name: re('تمر|تمور', true), not: /هندي|معمول|بسكويت|كيك|لوز|كاجو|رهش|حليب|شراب|عصير|دبس|مكسرات|لوح|كعك|شعيريه|شوكولا|بروتين|جوز|فستق|خل |كرات|محشي|صلصه|ني?وت/ },
  { to: 4748, name: /(^| )(علك|علكه|جيلي بينز|مصاص)/, not: /فيتامين|نيكوتين|غازات|زانثان|حموض/ },
  { to: 7327, name: /موتشي/, not: /ايس/ },
  { to: 499991, name: /(ايس ?كريم|ice cream)/, not: /بروتين|كاسات|اكواب|كوب|اوعيه|ملعقه|صانع|مجموعه|بسكويت|كونز|حلوي|جيلي|لعب|مسحوق|خليط|80 جم|بنكهه ايس|كاندي|اوريو|ماكينه/, from: [HOT_SAUCE] },

  // Meat, fish and ready food left at "Food".
  { to: 5812, name: /(^| )(روبيان|فيليه سمك|اصابع سمك|سمك مجمد|ناجتس سمك)/, not: /مجفف|بهار|نودلز|رقائق ال|شيبس|حساء|صلصه|roast|روست|كاري|ارز/ },
  { to: 5805, name: new RegExp(`^(?=.*(مجمد|طازج|بالقسماط|بالبقسماط|متبل|مفروم|بدون عظم)).*${w('دجاج|لحم|كبد|افخاذ|صدور|شاورما')}`),
    not: /نودلز|بيتزا|سندو|ساندو|سمبوسه|سبرينج|سبرنج|كبه|كورن دوغ|لقيمات|شيش برك|قطط|كلاب|برياني|ارز|بودره|طبق|وجبه|بهار|توابل|مرتديلا|لانشون|نقانق|ديك رومي|طازج.{0,4}ابك|شوربه|ميني بيتزا|حليب|رول|نباتي|تركيبه|بيض|جبن .*لحم|باستا|روبيان|خضار/ },
  { to: 6586, name: /بطاط(س|ا).{0,12}(مقلي|ودجز|ويدجز|مقطعه|كرينكل|كرنكل)|(lamb weston|early dawn) بطاطا/, not: /شيبس|رقائق|دجاج|سمك|بهار|وجبه/, from: [2392, 499989] },
];

type Path = number[];
/** The right category for a product, or null to leave it as it is. `path` is products.gpt_path (root first). */
export function fixCategory(name: string, path: Path, pathOf: (id: number) => Path | undefined): number | null {
  const leaf = path.at(-1);
  if (leaf == null) return null;
  const n = norm(name);
  const suspect = leaf === SIGNAGE || (leaf === HOT_SAUCE && !SAUCE.test(n));
  for (const r of RULES) {
    if (!r.name.test(n) || r.not?.test(n)) continue;
    if (path.includes(r.to)) return null;
    const to = pathOf(r.to);
    if (!to) continue;
    if (suspect || r.from?.includes(leaf) || (!r.only && to.slice(0, -1).includes(leaf))) return r.to;
    return null; // the first rule that knows this product decides
  }
  return null;
}

/** Single slips no rule covers, checked by hand on 2026-12-24: product id → category. */
export const BY_HAND: Record<number, number> = {
  1233: 7510, 1240: 7510, // dishwasher salt and capsules, under appliance accessories
  134106: 429, 136077: 429, // Wara feta, under skin care and vitamins
  28275: 433, 98757: 433, // almonds under cheese, mixed seeds under pore strips
  137571: 1529, 172941: 525, // zaatar under seafood, psyllium husk under hair care
  140101: 2503, 140105: 2503, 101592: 543616, // soap bars under baby bath, conditioner under food
  151872: 486, 151890: 486, 151891: 486, // the rest of the "Signage" batch
  165292: 434, 165294: 434, 165298: 434, 165299: 434, 165304: 434, 165306: 434, 165314: 434, 165315: 434, 165326: 434,
  165636: 4748, 165659: 2392, // the rest of the "Hot sauce" batch
};
