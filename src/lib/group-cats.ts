/**
 * Which Google categories belong to each browse group (data audit 2026-12-24).
 *
 * Groups used to be picked by words alone, so a product whose name lacked the exact word showed in no group at
 * all: 19,586 of 53,948 consumer products in stock, every fresh-milk product among them. And a word in a scent or
 * an ingredient put a product in the wrong group (shampoo under cleaners because of "منظف").
 *
 * `cats`: a product filed under one of these is in the group, whatever its name says.
 * `need`: a product found by the group's words must also be filed under one of these.
 * `not`:  words that keep a product out, however it was found (normalised like search_norm).
 * `catsNot`: words that keep out a product found by `cats` only.
 * `catsWith`: filed under one of these cats AND named with one of these words (a frozen-only brand, for example).
 */
export type GroupCats = { cats?: number[]; need?: number[]; not?: string[]; catsNot?: string[]; catsWith?: { cats: number[]; words: string[]; not?: string[] } };

const FROZEN = ['مجمد', 'frozen', 'فريز'];
/** Fresh fruit without dates (snacks) and tamarind. */
const FRUIT = [6566, 6571, 6572, 6573, 6574, 6582, 6589, 6593, 6602, 503759, 6809, 6614, 6810, 499906, 6626, 6625, 6624, 6633, 6640, 6639, 6638,
  6813, 6647, 6645, 6649, 6661, 6667, 6665, 6672, 6671, 6670, 6676, 6673, 6679, 6678, 6688, 6687, 6691, 6594, 503760, 6814];
/** Fresh vegetables without leafy greens and herbs (their own group). */
const VEG = [6716, 6570, 6568, 6580, 6587, 6591, 6590, 6592, 6808, 6596, 6595, 6600, 6599, 6598, 6609, 6608, 6613, 6816, 6615, 6620, 6619, 6618,
  6637, 6631, 6630, 6628, 6627, 6644, 6643, 6653, 6657, 6655, 6664, 6663, 6669, 6668, 6586, 6682, 6681, 6818, 505354, 505329, 6694, 6693, 6585, 6692, 6703, 6704, 499905];
const GREENS = [6569, 6581, 6584, 6597, 6717, 6610, 6629, 6656, 5792, 6695, 6706];
const NOT_CANNED = ['معلب', 'مخلل', 'مجفف', 'بودره', 'canned'];
/** Brands that sell vegetables frozen, fried or in tins only, often without saying so in the name (audit 2026-12-24). */
const NOT_FRESH_BRANDS = ['فارم فريت', 'farm frites', 'ماكين', 'lamb weston', 'مونتانا', 'الاهرام', 'امريكانا', 'لونا', 'المروه', 'العلالي', 'ساديا', 'ودجز', 'كرينكل',
  'el marwa', 'al ahram', 'montana', 'simplot', 'ardo', 'farm food'];
const SANDWICH = ['ساندويتش', 'ساندويش', 'سندويش', 'سندوتش', 'sandwich', 'كومبو', 'combo'];
const CAT_FOOD = ['ويسكاس', 'شيبا', 'قطط', 'whiskas'];
/** Words that keep a product out of every group of a department. */
export const NOT_IN_DEPT: Record<string, string[]> = {
  meat: [...SANDWICH, ...CAT_FOOD, 'كتكو', 'كيتكو', 'خلطه برياني', 'خليط دجاج', 'كاري دجاج', 'كاري لحم', 'حليب بقري', 'lamb weston', 'شوربه', 'رقائق', 'بهارات دجاج', 'بهارات لحم', 'دوسا'],
  seafood: [...SANDWICH, ...CAT_FOOD, 'برياني', 'كاري سمك', 'كاري روبيان', 'نودلز', 'دوسا', 'لبن', 'دانيت', 'زبادي'],
};

export const GROUP_CATS: Record<string, GroupCats> = {
  'fresh/fruit': { cats: FRUIT, need: [5795], not: [...FROZEN, ...NOT_CANNED, ...NOT_FRESH_BRANDS] },
  'fresh/veg': { cats: VEG, need: [5793], not: [...FROZEN, ...NOT_CANNED, ...NOT_FRESH_BRANDS] },
  'fresh/herbs': { cats: GREENS, need: [5793], not: [...FROZEN, ...NOT_CANNED, ...NOT_FRESH_BRANDS] },
  'meat/chicken': { need: [5805] },
  'meat/lamb': { need: [5805] },
  'meat/beef': { need: [5805], not: ['دجاج', 'chicken'] },
  'meat/mince': { need: [5805], not: ['طماطم', 'ثوم مفروم'] },
  'meat/cold': { cats: [5804], need: [5804, 5805] },
  'seafood/cannedfish': { cats: [5813], not: ['معكرون', 'مكرون'] },
  'dairy/milk': { cats: [418, 5724, 500093], need: [418, 5724, 428, 500093], catsNot: ['مكثف محلي'] },
  'dairy/laban': { cats: [1954, 6797], need: [428, 6797], not: ['لبنه', 'labneh'] },
  'dairy/cheese': { cats: [429, 1855, 5785, 6831, 6839], need: [429, 1855, 5785, 6831, 6839, 1954],
    not: ['ساندويش بجبن', 'كومبو', 'combo', 'فطاير', 'فطائر', 'تصبيره', 'بيتزا مبشوره', 'رقائق البطاط', 'رقائق الذره', 'الذره', 'منتفخات', 'مقرمش', 'كرواسون', 'معكرون', 'مكرون', 'فشار', 'ناتشو', 'سمبوس', 'كيك', 'بفك', 'محشي باللبنه'] },
  'dairy/butter': { cats: [5827, 5786, 5787, 6821], need: [5827, 5786, 5787, 6821], not: ['جبن', 'كراميل', 'بسكويت', 'كيك', 'فشار', 'ايس كريم', 'ويفر', 'كوكيز', 'معكرون'] },
  'dairy/eggs': { cats: [4627], not: [...SANDWICH, 'نودلز', 'معكرون', 'شكشوك', 'برجر', 'دوسا', 'توست'] },
  'dairy/desserts': { cats: [5743] },
  'bakery/bread': { cats: [424, 5748, 1573], need: [424, 5748, 1573, 5750] },
  'bakery/cereal': { cats: [4689, 4690] },
  'bakery/spreads': { cats: [4947, 2188, 4692, 3965, 5766], need: [4947, 2188, 4692, 3965, 5766] },
  'bakery/cake': { cats: [2194, 6195, 1895, 5751, 5750, 5749, 5904], need: [2194, 6195, 1895, 5751, 5750, 5749, 5904, 6785] },
  'pantry/rice': { cats: [4682], need: [4682], not: ['كراكر', 'رقائق', 'مقرمش', 'سناك', 'نودلز', 'بودنغ', 'بودنج', 'فشار', 'منفوش'] },
  'pantry/oil': { cats: [2126, 5765], need: [2126, 5765, 5827] },
  'pantry/sugar': { cats: [503734, 4611], need: [503734, 4611] },
  'pantry/flour': { cats: [2775, 2905, 2803, 5774, 5771, 2572, 5778, 5775, 7127, 5773, 6774, 5767, 5768, 5776], need: [2775, 2905, 2803, 5774, 5771, 2572, 5778] },
  'pantry/pasta': { cats: [434] },
  'pantry/legumes': { cats: [5796, 5797, 6259, 7196, 4688, 4687, 4684], need: [5796, 5797, 6577, 4688, 4687], not: ['ويفر', 'فول سوداني', 'شوكولا', 'رقائق', 'حلاوه', 'سناك'] },
  'pantry/canned': { cats: [5798, 5799, 5760, 500076, 2423], need: [5798, 5799, 5760, 500076, 2423, 5797], not: ['مرق'],
    catsWith: { cats: VEG, words: ['العلالي', 'لونا', 'ذره حلوه', 'فطر مشروم', 'معلب'], not: [...FROZEN, 'طازج', 'محليه', 'كويتي', 'بالكيلو'] } },
  'pantry/sauces': { cats: [1387, 6203, 500105, 1969, 500074, 4615, 5763, 4616, 5759, 4614, 6246, 6905, 2018, 1568, 5762, 500089, 6922, 2140, 499986, 1702, 500075, 5741, 5742, 6784, 6830],
    need: [427, 6922, 2140, 1702], catsWith: { cats: [2423], words: ['مرق'] } },
  'pantry/spices': { cats: [1529, 6199, 4610], need: [1529, 6199, 4610, 4608] },
  'drinks/water': { cats: [420] },
  'drinks/juice': { cats: [2887, 8036, 6848, 4943, 7486, 543536, 421] },
  'drinks/soda': { cats: [2628, 414], need: [2628, 414, 543534, 543535] },
  'drinks/hot': { cats: [2073, 1868, 415, 4418], need: [2073, 1868, 415, 4418] },
  'drinks/energy': { cats: [5723], need: [5723, 2628] },
  'snacks/chips': { cats: [2392, 1534, 6192, 1445, 3446, 2432, 5745, 7159], need: [423] },
  'snacks/choc': { need: [4748, 5776], not: ['دانيت', 'بودنغ', 'بودنج', 'مهلبيه'] },
  'snacks/biscuit': { cats: [2229, 5790], need: [2229, 5790, 4748] },
  'snacks/nuts': { cats: [433, 6812, 1755, 543651, 543652, 7427, 5744], need: [433, 6812, 1755, 423], not: ['تصبيره', 'فطاير', 'ساندويش', 'الذره', 'ايس كريم'] },
  'snacks/sweets': { cats: [4748, 6219, 6785], need: [4748, 6219], catsNot: ['شوكولا', 'chocolate', 'كيت كات', 'سنيكرز', 'جالكسي', 'مارس', 'كيندر', 'بسكويت', 'ويفر', 'kitkat', 'snickers'] },
  'frozen/fchicken': { need: [5805, 5814] },
  'frozen/fmeat': { need: [5805, 5814] },
  'frozen/fseafood': { need: [4629, 5814] },
  'frozen/icecream': { cats: [5788] },
  'frozen/frozenveg': { need: [5793, 5814, 6586],
    catsWith: { cats: [...VEG, ...GREENS, ...FRUIT], words: ['فارم فريت', 'farm frites', 'ماكين', 'lamb weston', 'مونتانا', 'الاهرام', 'امريكانا', 'ساديا', 'المروه', 'سياره', 'سيارا', 'لوتوسا', 'lutosa', 'امبورج', 'el marwa', 'simplot', 'ardo', 'farm food'],
      not: [...NOT_CANNED, 'فطر', 'ذره'] } },
  'frozen/ready': { cats: [5752, 499988, 499989, 6843], need: [5814, 5752, 5793, 5795, 5805, 4629, 5748, 6843] },
  'cleaning/laundry': { cats: [627], need: [627] },
  'cleaning/dishes': { cats: [4975, 7510], need: [4975, 7510] },
  'cleaning/surface': { cats: [623, 728], need: [623, 728, 3691, 2954, 4982, 7462], not: ['صحون', 'اطباق', 'مواعين', 'اواني'] },
  'cleaning/paper': { cats: [2530], need: [2530, 8071, 3691, 499913, 553] },
  'cleaning/bags': { cats: [2374], need: [2374, 4516] },
  'care/hair': { cats: [486], need: [486] },
  'care/body': { cats: [3208, 2747, 2503, 2592, 6104, 6753, 5980, 2522, 2526, 543573, 515, 5821], need: [474, 567, 5821] },
  'care/oral': { cats: [526], need: [526] },
  'care/deo': { cats: [543598, 543599, 6862], need: [543598, 543599, 6862] },
  'care/shave': { cats: [528], need: [528] },
  'care/women': { cats: [2564, 2387], need: [2564, 2387] },
  'beauty/skin': { cats: [567], need: [567] },
  'beauty/makeup': { cats: [6034, 2934, 4929], need: [6034, 2934, 4929] },
  'kids/kdiapers': { cats: [551, 553, 2949], need: [551, 553, 2949] },
  'kids/kmilk': { cats: [562], need: [562] },
  'kids/kcare': { cats: [4678, 5252], need: [4678, 5252] },
  'health/vitamins': { cats: [525, 5702], need: [525, 5702] },
  'health/firstaid': { cats: [508, 1680, 4551], need: [508, 1680, 4551] },
  'pets/cats': { cats: [3367, 4999, 5002], need: [3367, 4999, 5002] },
  'pets/dogs': { cats: [3530, 5011, 4990, 4993, 5024], need: [3530, 5011, 4990, 4993, 5024] },
};
