import { normalize } from './search.ts';

/**
 * «بديل أرخص» (fixed feature 13): when may one product stand in for another?
 * It used to be enough to share a word tag and a size, and half the suggestions were another thing altogether
 * (yoghurt for a fish, lettuce for tomatoes: 2026-12-28). Now both must sit in the same Google category and their
 * names must say the same kind of thing. A missed suggestion is better than a wrong one.
 */
export type Comparable = { name_ar: string; gpt_path?: number[] | null };

/** What the names say the product is. Two names must agree on every one of these. Matched on whole words, after normalize(). */
const KINDS: string[] = [
  // Meat and fish
  'دجاج|دجاجه|فروج|chicken', 'بقر|بقري|بقريه|عجل|beef|veal', 'غنم|غنمي|خروف|ضان|حمل|لحم نعيمي|lamb|mutton', 'ديك|حبش|turkey', 'بط|بطه|duck', 'سمان|quail',
  'صدر|صدور|breasts?', 'فخذ|افخاذ|افخاد|thighs?', 'سيقان|ساق|دبوس|دبابيس|drumsticks?|legs?', 'جناح|اجنحه|جوانح|wings?', 'مفروم|مفرومه|minced?|ground', 'برجر|برغر|همبرغر|burgers?',
  'ستيك|steaks?|stick', 'ريش|ضلوع|اضلاع|ribs?|chops?', 'مكعبات|cubes?|diced', 'كبده|كبد|قوانص|قلوب|قلب|رقبه|رقاب|عظام|عظم|كوارع|كرش|لسان|livers?|gizzards?|necks?|bones?',
  'ناجت|ناجتس|نجتس|ناغتس|nuggets?', 'ستربس|ستريبس|اصابع|strips?|fingers?', 'كرات|كفته|كباب|meatballs?|balls?|kofta|kebab', 'شاورما|شاورمه|shawarma', 'نقانق|سجق|هوت دوج|هوت دوغ|sausages?|franks?|hot ?dogs?',
  'بوب كورن|بوبكورن|فشار|popcorn', 'كوردن بلو', 'زينجر|زينج|زنجر|zinger', 'مرتديلا|مرتديلة|mortadella', 'سلامي|ببروني|بيبروني|salami|pepperoni', 'لانشون|luncheon', 'فيليه|fillets?', 'مدخن|مدخنه|smoked', 'مقرمش|مقرمشه|بالبقسماط|بقسماط|breaded|crispy',
  'روبيان|ربيان|جمبري|shrimps?|prawns?', 'سلمون|salmon', 'تونه|تونا|tuna', 'سردين|sardines?', 'ماكريل|mackerel', 'هامور|grouper', 'بلطي|تيلابيا|tilapia', 'زبيدي|pomfret', 'ميد|mullet', 'سيباس|sea ?bass', 'سيبريم|دنيس|sea ?bream', 'باسا|basa', 'كاليماري|حبار|squid|calamari', 'سلطعون|كابوريا|crabs?', 'شعري', 'نقرور|نجرور', 'سبيطي', 'بالول', 'cod',
  // Dairy
  'حليب|milk', 'لبن', 'زبادي|روب|yogh?urt', 'لبنه|labneh', 'كفير|kefir', 'يوناني|يونانيه|greek', 'كاسترد|custard', 'بودنغ|بودينغ|بودينج|pudding', 'مهلبيه', 'قشطه|قشده|قيمر', 'كريمه|كريم|cream|creme', 'طبخ|طهي|cooking', 'خفق|whipping|whipped', 'زبده|butter', 'سمن|سمنه|ghee',
  'جبنه|جبن|اجبان|cheese', 'شيدر|cheddar', 'موزاريلا|mozzarella', 'فيتا|feta', 'حلوم|halloumi', 'قشقوان|kashkaval', 'بارميزان|بارميجيانو|parmesan', 'عكاوي|akkawi', 'نابلسي|نابلسيه', 'جوده|جودا|غودا|gouda', 'ايدام|edam', 'مثلثات|triangles?', 'مبشور|مبشوره|shredded|grated', 'شرائح|شريحه|slices?|sliced', 'ماعز|goat', 'جاموس|buffalo', 'مصريه|مصري|egyptian', 'مشلله|مجدوله|شلل|string', 'بري|brie', 'ماسكربوني|ماسكاربوني|mascarpone', 'رومي', 'بيضاء|ابيض|white',  'دمياطي|domiati', 'كريميه|creamy',
  // Nuts, pulses, grains, oils
  'لوز|almonds?', 'كاجو|cashews?', 'فستق|pistachios?', 'سوداني|peanuts?', 'جوز|عين الجمل|walnuts?', 'بندق|hazelnuts?', 'هند|coconuts?', 'بذور|بذر|حب|لب|seeds?', 'كتان|flax', 'شيا|chia', 'سمسم|sesame', 'شمس|عباد|sunflower', 'قرع|يقطين|pumpkin', 'مشكل|مشكله|mixed|mix',
  'عدس|lentils?', 'حمص|chickpeas?|chana', 'ماش|moong|mung', 'فاصوليا|فاصولياء|kidney|beans?', 'لوبيا|lobia', 'فول|foul|fava', 'بازلاء|بازيلا|peas', 'مجروش|مجروشه|split', 'اوراد|urad', 'تور|toor',
  'ارز|رز|rice', 'بسمتي|basmati', 'كالروز|calrose', 'ياسمين|jasmine', 'مسلوق|parboiled|sella', 'اسمر|سمراء|brown', 'كامل(?! (ال)?دسم)|كامله(?! (ال)?دسم)|whole|wholemeal', 'برغل|bulgur', 'كينوا|quinoa', 'شوفان|oats?', 'جريش|هريس',
  'دقيق|طحين|flour', 'سميد|semolina|rava', 'نشا|starch', 'ذره|corn|maize', 'خميره|yeast', 'بيكنج|baking',
  'زيت|oil', 'زيتون|olives?', 'كانولا|canola', 'نخيل|palm', 'بوماس|بوميس|pomace', 'نباتي|vegetable oil', 'خردل|mustard', 'بكر|virgin', 'خل|vinegar', 'تفاح|apples?', 'عنب|grapes?', 'بلسميك|balsamic', 'رمان|pomegranate', 'طحينه|tahini', 'حلاوه|halwa',
  'معكرونه|مكرونه|باستا|pasta|macaroni', 'نودلز|نودل|رامن|noodles?|ramen', 'شعيريه|vermicelli', 'لازانيا|lasagn[ae]', 'كانيلوني|cannelloni', 'سباغيتي|سباجيتي|spaghetti', 'كسكس|couscous',
  // Sweets, bakery, snacks
  'شوكولاته|شوكولاتة|شوكولا|شوكولاطه|chocolates?', 'داكنه|دارك|dark', 'علكه|لبان|gum', 'جيلي|جلي|jelly|gumm(?:y|ies)', 'ويفر|wafers?', 'مصاصه|مصاصات|لوليبوب|lollipops?', 'توفي|تافي|كراميل|toffee|caramel', 'مارشميلو|marshmallows?', 'حلوي|cand(?:y|ies)', 'بسكويت|بسكوت|biscuits?', 'كوكيز|cookies?', 'معمول|maamoul', 'كيك|كعك|كيكه|كعكه|cakes?', 'براوني|brownies?', 'دونات|donuts?', 'شابوره|rusks?', 'كراكرز|كراكر|crackers?', 'دايجستف|digestive', 'رول|rolls?',
  'خبز|bread', 'توست|toast', 'كرواسون|كرواسان|كروسان|croissants?', 'بريوش|brioche', 'براتا|paratha', 'تورتيلا|tortillas?', 'صمون|buns?', 'بيتزا|pizza', 'فطيره|فطائر|pies?',
  'شيبس|رقائق|chips|crisps|flakes', 'بطاطس|بطاطا|potato(?:es)?', 'جرانولا|granola', 'موسلي|muesli', 'مربي|jam|marmalade', 'عسل|honey', 'سدر', 'شراب|syrup', 'زبده الفول|peanut butter', 'ملح|salt',
  'ايس|ايسكريم|ice', 'مثلجات|سوربيه|sorbet', 'سكر|sugar', 'بني|بنيه', 'محلي|ستيفيا|sweetener|stevia', 'بان ?كيك|pancakes?', 'لقيمات|لقمه القاضي', 'بلالم|بالابام|دوسا|idli|dosa',
  // Free-from and organic: what the buyer picked it for
  'جلوتين|غلوتين|gluten', 'لاكتوز|lactose', 'عضوي|عضويه|organic', 'بدون سكر|خالي من السكر|خاليه من السكر|سكر مضاف|sugar ?free', 'بروتين|protein',
  // Dates, dried and fresh produce
  'تمر|تمور|رطب|dates?', 'سكري', 'خلاص', 'عجوه|ajwa', 'مجدول|مدجول|medjool', 'برحي', 'صقعي', 'خضري', 'صفاوي', 'محشي|محشيه|محشو|محشوه|stuffed|filled', 'زبيب|كشمش|raisins?', 'تين|figs?', 'مشمش|apricots?', 'نعناع|mint', 'كزبره|coriander', 'بقدونس|parsley', 'شبت|dill', 'خس|lettuce', 'جرجير|rocca|arugula', 'ملوخيه', 'خوخ|برقوق|قراصيا|prunes?|plums?', 'توت|berr(?:y|ies)|blueberr(?:y|ies)', 'فراوله|strawberr(?:y|ies)', 'كرز|cherr(?:y|ies)', 'كرزيه|شيري|cherry', 'يوسفي|ماندرين|كلمنتينا|كليمنتين|كلمنتين|mandarins?|clementines?', 'بوملي|pumm?elo', 'جريب فروت|grapefruit', 'فطر|مشروم|mushrooms?', 'طماطم|طماط|tomato(?:es)?', 'خيار|cucumbers?', 'هليون|asparagus', 'بصل|onions?', 'ثوم|garlic', 'حار|حاره|تشيلي|تشيللي|شطه|فلفل حار|chill?i(?:es)?|spicy|hot', 'مقطع|مقطعه|cut|chunks?', 'مجفف|مجففه|dried', 'مخلل|مخللات|pickled?|pickles?', 'معجون|paste', 'مجمد|مجمده|frozen',
  // Ready dishes
  'سمبوسه|سمبوسك|samosas?', 'فلافل|falafel', 'ورق عنب|dolma', 'سبرينغ|سبرنج|spring', 'كبه|kibbeh', 'برياني|biryani', 'مجبوس|majboos', 'كومبو|combo', 'خضار|خضروات|veg|vegetables?', 'بيض|eggs?', 'سمك|fish', 'لحم|meat', 'كاري|curry', 'ساندويتش|ساندويش|sandwich(?:es)?', 'سلطه|salad', 'شوربه|حساء|soup', 'ستيو|stew', 'فرايز|مقليه|fries|fried',
  // Cleaning and paper
  'مسحوق|بودره|powder', 'سائل|liquid', 'جل|gel', 'كبسولات|كبسوله|اقراص|pods?|capsules?|tablets?', 'منعم|softener', 'مبيض|bleach', 'بقع|stains?', 'عبايه|عبايات|abaya', 'صابون|صابونه|soap', 'بخاخ|سبراي|spray', 'رغوه|foam', 'مناديل|محارم|tissues?|wipes|napkins?', 'مبلل|مبلله|wet|wipes', 'جيب|pocket', 'مطبخ|kitchen', 'تواليت|حمام|مرحاض|toilet', 'سفره|table', 'وجه|facial|face', 'زجاج|glass', 'ارضيات|ارضيه|floors?', 'معطر|معطرات|freshener', 'بخور|عود|oud', 'اعاده تعبئه|عبوه تعبئه|refill', 'مزيل|remover', 'مطهر|معقم|disinfectant|sanitizer', 'فحم|charcoal', 'ورق|paper', 'قصدير|المنيوم|الومنيوم|foil|aluminium', 'بلاستيك|بلاستيكيه|plastic', 'اكياس|كيس|bags?',
  // Personal care
  'شامبو|shampoo', 'بلسم|conditioner', 'ماسك|قناع|mask', 'سيروم|serum', 'صبغه|صبغ|dye|colou?r', 'مثبت|hairspray', 'شمع|واكس|wax', 'لوشن|lotion', 'غسول|wash|cleanser', 'مقشر|سكراب|scrub', 'واقي|sunscreen|spf', 'فازلين|vaseline|petroleum', 'فرشاه|فرش|brush(?:es)?', 'خيط|floss', 'فم|mouthwash', 'اسنان|tooth ?paste', 'عرق|تعرق|deodorant|antiperspirant', 'رول اون|roll ?on', 'شفرات|شفره|موس|blades?|razors?', 'ماكينه|machine', 'قشره|dandruff', 'هدايا|هديه|gift', 'مجموعه|طقم|set',
  'للاطفال|اطفال|طفل|بيبي|مواليد|حديثي الولاده|رضع|kids?|baby|babies|newborn|infants?', 'رجال|رجالي|الرجال|men', 'نساء|سيدات|نسائي|نسائيه|حريمي|women', 'كلوت|بانتس|سراويل|pants', 'قطن|قطنيه|cotton',
  // Pets
  'جاف|جافه|dry', 'رطب|wet', 'صغيره|kittens?|pupp(?:y|ies)|junior',
  // Devices
  'فولد|fold', 'فليب|flip', 'ايفون|iphone', 'ايباد|ipad', 'ماك|ماكبوك|macbook', 'برو|pro', 'ماكس|max', 'الترا|ultra', 'بلس|plus',
  'لاسلكي|لاسلكيه|wireless', 'سلكي|سلكيه|wired', 'راس|headphones?|headset', 'اذن|earbuds?|earphones?', 'العاب|gaming', 'بلوتوث|bluetooth', 'محمول|محموله|portable', 'علوي|علويه', 'امامي|اماميه', 'حوضين', 'نشافه|تجفيف|مجفف', 'فريزر|freezer', 'روبوت|روبوتيه|robot', 'توصيل|كيبل|كابل|cable', 'شاحن|charger', 'كفر|حافظه|غطاء|جراب|case|cover', 'واقي شاشه|لاصقه|protector',
];
const LEAD = 'و?(?:بال|لل|ال|ب|ل|ك)?';
const KIND_RES = KINDS.map((k) => new RegExp(`(?:^| )${LEAD}(?:${k})(?= |$)`));

/** Numbers that name the kind, not the amount: nappy size, baby formula stage. */
const STAGE = /(?:^| )(?:مقاس|رقم|المرحله|مرحله|stage|size|no)\.? (\d+)(?= |$)/;

const clean = (name: string) => normalize(name).replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
/** A perfume is bought for its own scent, so another one never stands in for it. */
const PERFUME = 479;

export function kindOf(name: string): string {
  const n = clean(name);
  return KIND_RES.flatMap((re, i) => (re.test(n) ? [i] : [])).join(',') + '#' + (n.match(STAGE)?.[1] ?? '');
}

/** Categories that hold many different things ("vegetables", "cheese"): the names must say which one. */
const WIDE = [5793, 429];

/** The product's own Google category, the last of its path. */
export const leafOf = (p: Comparable) => p.gpt_path?.at(-1) ?? null;

export function similarProduct(a: Comparable, b: Comparable): boolean {
  const leaf = leafOf(a);
  if (!leaf || leaf !== leafOf(b) || leaf === PERFUME) return false;
  const kind = kindOf(a.name_ar);
  if (kind !== kindOf(b.name_ar)) return false;
  // A wide category ("food", "sweets") says little by itself, so the names must have named the kind.
  return kind !== '#' || (a.gpt_path!.length >= 4 && !WIDE.includes(leaf));
}

/** Electronics and home appliances: Google categories 222 and 604. */
const DEVICES = [222, 604];
/** Far below the price is another class of product (a 0.900 wired earphone for a 10 KD wireless one), not a cheaper one of the same. */
export const alternativeFloor = (path?: number[] | null) => (path?.some((id) => DEVICES.includes(id)) ? 0.5 : 0.3);
