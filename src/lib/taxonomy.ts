import { GROUP_CATS, NOT_IN_DEPT } from './group-cats.ts';

/**
 * Browse tree: departments, then groups. A product belongs to a group when its
 * normalized name contains one of the group's words (and none of its `not` words).
 * Words are written already normalized (ا not أ, ه not ة, ي not ى) to match `search_norm`.
 */
export type Group = { id: string; name: string; /** With gpt: the name must match this too, when the group is opened on its own. */ named?: string; words: string[]; not?: string[]; /** Google Product Taxonomy ids: when set, browse by these (products.gpt_path) instead of words. */ gpt?: number[];
  /** Word-tagged food groups: the product must also be filed under one of these Google categories (Fawaz 2026-12-23: «أرزكو جبنة» in rice, «تفاح سكري» in sugar). */ needGpt?: number[];
  /** A finer level inside the group, like Lulu's «أرز ← بسمتي» (Fawaz 2026-12-23): picked by words within the group. */ subs?: Group[] };
export type Department = { id: string; name: string; icon: string; groups: Group[] };

export const DEPARTMENTS: Department[] = [
  {
    id: 'fresh', name: 'خضار وفواكه', icon: '🥬',
    groups: [
      { id: 'fruit', name: 'فواكه', words: ['تفاح', 'موز=', 'برتقال', 'عنب', 'فراوله', 'مانجو', 'بطيخ', 'كيوي', 'رمان', 'افوكادو', 'ليمون', 'apple', 'banana', 'orange'], not: ['عصير', 'juice', 'نكهه', 'شامبو', 'مربي', 'نكتار', 'شراب', 'مشروب', 'شاي', 'سفن', 'موهيتو', 'جبن'] },
      { id: 'veg', name: 'خضار', words: ['طماط', 'خيار', 'بطاط', 'بصل', 'جزر', 'خس', 'فلفل رومي', 'كوسا', 'باذنجان', 'ثوم', 'ملفوف', 'زهره', 'بروكلي'], not: ['معجون', 'صلصه', 'كاتشب', 'شيبس', 'مجمد', 'مقلي', 'chips', 'عصير', 'فاصوليا', 'بهار'] },
      { id: 'herbs', name: 'ورقيات وأعشاب', words: ['بقدونس', 'كزبره', 'نعناع', 'ريحان', 'جرجير', 'سبانخ'], not: ['شاي', 'معجون', 'عصير', 'مشروب', 'سفن'] },
    ],
  },
  {
    id: 'meat', name: 'لحوم ودواجن', icon: '🍗',
    groups: [
      { id: 'chicken', name: 'دجاج ودواجن', words: ['دجاج', 'chicken', 'صدور', 'افخاذ', 'اجنحه', 'شيش طاووق', 'ديك رومي', 'حبش', 'بط='], not: ['مرق', 'نكهه', 'شيبس', 'اندومي', 'نودلز', 'بهار', 'لانشون', 'مرتديلا', 'نقانق', 'ناجتس', 'nuggets', 'شوربه', 'طعام قطط', 'اكل قطط'] },
      { id: 'lamb', name: 'لحم غنم', words: ['غنم', 'خروف', 'ضان', 'حري=', 'نعيمي', 'سواكني', 'lamb', 'mutton'], not: ['مرق', 'نكهه', 'بهار'] },
      { id: 'beef', name: 'لحم بقر وعجل', words: ['بقر', 'عجل', 'ستيك', 'انقوس', 'انجوس', 'واغيو', 'beef', 'veal', 'steak', 'angus', 'wagyu'], not: ['مرق', 'نكهه', 'لانشون', 'مرتديلا', 'نقانق', 'بهار', 'جبن'] },
      { id: 'mince', name: 'مفروم وبرجر وكباب', words: ['مفروم', 'برجر', 'برقر', 'كباب', 'كفته', 'minced', 'burger', 'kebab', 'kofta'], not: ['خبز', 'صوص', 'صلصه', 'بهار'] },
      { id: 'cold', name: 'مرتديلا ولانشون ونقانق', words: ['مرتديلا', 'نقانق', 'سجق', 'لانشون', 'بسطرمه', 'تيركي', 'sausage', 'luncheon', 'mortadella', 'salami', 'hot dog'] },
    ],
  },
  {
    id: 'seafood', name: 'أسماك وبحريات', icon: '🐟',
    groups: [
      { id: 'fish', name: 'أسماك', words: ['سمك', 'سمكه', 'سلمون', 'هامور', 'زبيدي', 'شعري=', 'صافي=', 'سبيطي', 'بلطي', 'فيليه سمك', 'fish=', 'salmon', 'hammour', 'tilapia'], not: ['زيت سمك', 'طعام قطط', 'اكل قطط', 'omega', 'بهار', 'نكهه', 'صلصه', 'مرق', 'رقائق'] },
      { id: 'shrimp', name: 'روبيان وبحريات', words: ['روبيان', 'جمبري', 'كاليماري', 'حبار', 'سلطعون', 'كابوريا', 'shrimp', 'prawn', 'calamari', 'squid', 'crab'], not: ['رقائق', 'بهار', 'نكهه', 'نودلز', 'شيبس', 'chips', 'مرق', 'صلصه'] },
      { id: 'cannedfish', name: 'تونة وسردين', words: ['تونه', 'تونا', 'سردين', 'انشوفه', 'tuna', 'sardine'], not: ['طعام قطط', 'اكل قطط', 'cat'] },
    ],
  },
  {
    id: 'dairy', name: 'ألبان وبيض', icon: '🥛',
    groups: [
      { id: 'milk', name: 'حليب', words: ['حليب', 'milk='], not: ['شوكولا', 'بسكويت', 'اطفال', 'رضع', 'كاكاو', 'chocolate', 'قهوه', 'لاتيه', 'كافيه', 'اسبريسو', 'موكا', 'نسكافيه', 'كيك', 'رقائق'], subs: [
        { id: 'fresh', name: 'طازج', words: ['طازج', 'fresh'], not: ['طويل الاجل', 'مجفف', 'بودره'] },
        { id: 'long', name: 'طويل الأجل', words: ['طويل الاجل', 'uht', 'معقم'] },
        { id: 'powder', name: 'بودرة', words: ['بودره', 'مجفف', 'powder', 'نيدو', 'nido'] },
        { id: 'evap', name: 'مبخر ومكثف', words: ['مبخر', 'مكثف', 'evaporated', 'condensed'] },
        { id: 'flav', name: 'بالنكهات', words: ['فراوله', 'موز', 'نكهه', 'strawberry', 'banana', 'زعفران'] },
        { id: 'plant', name: 'نباتي (لوز، شوفان، صويا)', words: ['لوز', 'شوفان', 'صويا', 'جوز الهند', 'almond', 'oat', 'soy'] },
      ] },
      { id: 'laban', name: 'لبن وزبادي', words: ['لبن=', 'روب=', 'زبادي', 'yoghurt', 'yogurt', 'laban'], not: ['لبنه'], subs: [
        { id: 'labandrink', name: 'لبن', words: ['لبن=', 'laban'] },
        { id: 'yog', name: 'روب وزبادي', words: ['روب=', 'زبادي', 'yoghurt', 'yogurt'], not: ['يوناني', 'greek'] },
        { id: 'greek', name: 'يوناني', words: ['يوناني', 'greek'] },
      ] },
      { id: 'cheese', name: 'أجبان ولبنة', words: ['جبن', 'جبنه', 'لبنه', 'cheese', 'حلوم', 'شيدر', 'موزاريلا'], not: ['شيبس', 'بسكويت', 'chips'], subs: [
        { id: 'labneh', name: 'لبنة', words: ['لبنه', 'labneh'] },
        { id: 'white', name: 'أبيض وفيتا', words: ['فيتا', 'ابيض', 'عكاوي', 'نابلسي', 'feta'] },
        { id: 'slices', name: 'شرائح وشيدر', words: ['شرائح', 'شيدر', 'slices', 'cheddar'] },
        { id: 'spread', name: 'قابل للدهن ومثلثات', words: ['قابل للدهن', 'مثلثات', 'كريمي', 'spread', 'triangles', 'بوك', 'puck', 'كيري', 'kiri'] },
        { id: 'moz', name: 'موزاريلا ومبشور', words: ['موزاريلا', 'مبشور', 'mozzarella', 'shredded', 'بارميزان', 'parmesan'] },
        { id: 'halloumi', name: 'حلوم', words: ['حلوم', 'halloumi'] },
      ] },
      { id: 'butter', name: 'زبدة وقشطة', words: ['زبده', 'قشطه', 'كريمه طبخ', 'كريمه خفق', 'butter', 'cream='], not: ['فول سوداني', 'peanut', 'ايس كريم', 'كريم شعر', 'كريم بشره', 'ice cream'] },
      { id: 'eggs', name: 'بيض', words: ['بيض=', 'eggs'], not: ['شوكولا', 'كيندر', 'بسكويت', 'شامبو', 'سخان'] },
      { id: 'desserts', name: 'حلويات مبردة', words: ['مهلبيه', 'كريم كراميل', 'بودنج', 'جيلو', 'pudding', 'custard'] },
    ],
  },
  {
    id: 'bakery', name: 'مخبوزات وفطور', icon: '🍞',
    groups: [
      { id: 'bread', name: 'خبز وصمون وتوست', needGpt: [1876], words: ['خبز', 'صمون', 'توست', 'تورتيلا', 'كرواسون', 'رقاق', 'bread', 'buns'], not: ['فتات', 'محمصه'] },
      { id: 'cereal', name: 'حبوب الإفطار', needGpt: [431], words: ['كورن فليكس', 'شوفان', 'cereal', 'oats', 'كورنفليكس', 'جرانولا'] },
      { id: 'spreads', name: 'عسل ومربى وأدهان', needGpt: [427, 5740, 4748], words: ['عسل', 'مربي', 'نوتيلا', 'طحينه', 'زبده فول سوداني', 'honey', 'jam=', 'nutella'], not: ['شامبو', 'صابون', 'حبوب', 'تشيريوز', 'رقائق', 'حمص'] },
      { id: 'cake', name: 'كيك ومعجنات', needGpt: [1876, 2660], words: ['كيك', 'كعك', 'مافن', 'دونات', 'cake='], not: ['خليط كيك'] },
    ],
  },
  {
    id: 'pantry', name: 'مواد غذائية أساسية', icon: '🍚',
    groups: [
      { id: 'rice', name: 'أرز', needGpt: [431], words: ['ارز', 'رز=', 'بسمتي', 'rice=', 'basmati'], not: ['حليب', 'طحين ارز', 'حلوي', 'زيت'], subs: [
        { id: 'basmati', name: 'بسمتي', words: ['بسمتي', 'basmati'] },
        { id: 'white', name: 'أبيض وحبة طويلة', words: ['ابيض', 'حبه طويله', 'long grain', 'white rice'], not: ['بسمتي'] },
        { id: 'brown', name: 'بني', words: ['بني', 'اسمر', 'brown'] },
        { id: 'egyptian', name: 'مصري وحبة قصيرة', words: ['مصري', 'كالروز', 'حبه قصيره', 'egyptian', 'calrose'] },
        { id: 'sushi', name: 'ياباني وسوشي', words: ['سوشي', 'ياباني', 'sushi', 'jasmine', 'ياسمين'] },
      ] },
      { id: 'oil', name: 'زيوت وسمن', needGpt: [2660, 428], words: ['زيت', 'سمن', 'oil=', 'ghee'], not: ['زيت شعر', 'زيت محرك', 'زيت اطفال', 'تونه', 'سردين', 'sardine', 'tuna'], subs: [
        { id: 'sunflower', name: 'دوار الشمس', words: ['دوار الشمس', 'عباد الشمس', 'sunflower'] },
        { id: 'olive', name: 'زيت زيتون', words: ['زيتون', 'olive'] },
        { id: 'corn', name: 'ذرة', words: ['ذره', 'corn'] },
        { id: 'veg', name: 'نباتي وكانولا', words: ['كانولا', 'نباتي', 'canola', 'vegetable oil'] },
        { id: 'ghee', name: 'سمن', words: ['سمن', 'ghee'] },
      ] },
      { id: 'sugar', name: 'سكر وملح', needGpt: [2660, 4608], words: ['سكر', 'ملح', 'sugar', 'salt='], not: ['خال من السكر', 'خالي من السكر', 'بدون سكر', 'بدون اضافه', 'sugar free', 'شيبس', 'chips', 'نكتار', 'عصير', 'مشروب', 'زيرو', 'رقائق', 'مغطاه'], subs: [
        { id: 'sugar', name: 'سكر', words: ['سكر', 'sugar'] },
        { id: 'salt', name: 'ملح', words: ['ملح', 'salt='] },
      ] },
      { id: 'flour', name: 'طحين وخلطات', needGpt: [2660, 431], words: ['طحين=', 'دقيق=', 'خميره', 'بيكنج', 'خليط كيك', 'flour'], not: ['معكرونه'] },
      { id: 'pasta', name: 'معكرونة ونودلز', needGpt: [434], words: ['معكرونه', 'مكرونه', 'باستا', 'سباغيتي', 'اسباجيتي', 'شعيريه', 'اندومي', 'نودلز', 'pasta', 'noodle', 'spaghetti'], subs: [
        { id: 'pasta', name: 'معكرونة', words: ['معكرونه', 'مكرونه', 'باستا', 'سباغيتي', 'اسباجيتي', 'pasta', 'spaghetti', 'penne'] },
        { id: 'vermicelli', name: 'شعيرية', words: ['شعيريه', 'vermicelli'] },
        { id: 'noodles', name: 'نودلز', words: ['نودلز', 'اندومي', 'noodles', 'indomie'] },
      ] },
      { id: 'legumes', name: 'بقوليات', needGpt: [430, 431], words: ['عدس', 'حمص', 'فول=', 'فاصوليا', 'لوبيا', 'برغل', 'lentil', 'chickpea'], not: ['فول سوداني', 'peanut'], subs: [
        { id: 'lentils', name: 'عدس', words: ['عدس', 'lentil'] },
        { id: 'chickpeas', name: 'حمص', words: ['حمص', 'chickpea'] },
        { id: 'beans', name: 'فول وفاصوليا', words: ['فول=', 'فاصوليا', 'لوبيا', 'beans'] },
        { id: 'bulgur', name: 'برغل', words: ['برغل', 'bulgur'] },
      ] },
      { id: 'canned', name: 'معلبات', needGpt: [427, 430, 432, 2423], words: ['ذره حلوه', 'فول مدمس', 'معلب', 'فطر', 'زيتون', 'مخلل', 'canned', 'olives', 'pickles'], not: ['تونه', 'سردين', 'زيت زيتون'], subs: [
        { id: 'corn', name: 'ذرة', words: ['ذره حلوه', 'sweet corn'] },
        { id: 'mushroom', name: 'فطر', words: ['فطر', 'mushroom'] },
        { id: 'olives', name: 'زيتون', words: ['زيتون', 'olives'] },
        { id: 'pickles', name: 'مخللات', words: ['مخلل', 'pickles'] },
        { id: 'foul', name: 'فول مدمس', words: ['فول مدمس', 'foul'] },
      ] },
      { id: 'sauces', name: 'صلصات ومعجون', needGpt: [427, 2660], words: ['صلصه', 'معجون طماطم', 'كاتشب', 'مايونيز', 'خردل', 'مرق', 'ketchup', 'mayonnaise', 'sauce'], not: ['معجون اسنان'], subs: [
        { id: 'ketchup', name: 'كاتشب', words: ['كاتشب', 'ketchup'] },
        { id: 'mayo', name: 'مايونيز', words: ['مايونيز', 'mayonnaise'] },
        { id: 'paste', name: 'معجون طماطم', words: ['معجون طماطم', 'tomato paste'] },
        { id: 'stock', name: 'مرق', words: ['مرق', 'stock'] },
      ] },
      { id: 'spices', name: 'بهارات', needGpt: [4608], words: ['بهارات', 'بهار', 'كمون', 'كركم', 'فلفل اسود', 'هيل=', 'زعفران', 'قرفه', 'لومي', 'spice', 'cumin', 'saffron', 'cardamom'], not: ['شاي', 'قهوه', 'مشروب'] },
    ],
  },
  {
    id: 'drinks', name: 'مشروبات', icon: '🥤',
    groups: [
      { id: 'water', name: 'مياه', needGpt: [420], words: ['مياه', 'ماء=', 'water='], not: ['ماء ورد', 'مزيل عرق', 'micellar', 'تواليت', 'عطر', 'edt'], subs: [
        { id: 'still', name: 'مياه شرب', words: ['مياه', 'ماء=', 'water='], not: ['فوار', 'غازيه', 'sparkling'] },
        { id: 'sparkling', name: 'مياه فوارة', words: ['فوار', 'غازيه', 'sparkling'] },
      ] },
      { id: 'juice', name: 'عصائر', needGpt: [2887, 8036, 6848], words: ['عصير', 'نكتار', 'juice', 'nectar', 'شراب'], subs: [
        { id: 'orange', name: 'برتقال', words: ['برتقال', 'orange'] },
        { id: 'apple', name: 'تفاح', words: ['تفاح', 'apple'] },
        { id: 'mango', name: 'مانجو', words: ['مانجو', 'mango'] },
        { id: 'mixed', name: 'مشكل وكوكتيل', words: ['مشكل', 'كوكتيل', 'mixed', 'cocktail', 'فواكه'] },
      ] },
      { id: 'soda', name: 'مشروبات غازية', needGpt: [2628, 420, 8036], words: ['بيبسي', 'كولا', 'سفن اب', 'ميرندا', 'سبرايت', 'فانتا', 'ماونتن', 'غازي', 'pepsi', 'cola', '7up', 'sprite', 'fanta'], subs: [
        { id: 'cola', name: 'كولا', words: ['بيبسي', 'كولا', 'pepsi', 'cola'], not: ['دايت', 'زيرو', 'diet', 'zero'] },
        { id: 'lemon', name: 'ليمون', words: ['سفن اب', 'سبرايت', '7up', 'sprite', 'ليمون'], not: ['دايت', 'زيرو', 'diet', 'zero'] },
        { id: 'diet', name: 'دايت وزيرو', words: ['دايت', 'زيرو', 'diet', 'zero'] },
      ] },
      { id: 'hot', name: 'شاي وقهوة', needGpt: [1868, 2073], words: ['شاي', 'قهوه', 'نسكافيه', 'كابتشينو', 'هيل=', 'tea=', 'coffee', 'nescafe'], not: ['ملعقه شاي', 'كوب='], subs: [
        { id: 'tea', name: 'شاي', words: ['شاي', 'tea='], not: ['كرك'] },
        { id: 'karak', name: 'كرك', words: ['كرك', 'karak'] },
        { id: 'instant', name: 'قهوة سريعة', words: ['سريعه', 'نسكافيه', 'nescafe', 'instant', '3 في 1', '3in1'] },
        { id: 'arabic', name: 'قهوة عربية', words: ['عربيه', 'هيل=', 'arabic coffee'] },
        { id: 'beans', name: 'بن وكبسولات', words: ['حبوب', 'مطحون', 'كبسولات', 'beans', 'ground', 'capsules', 'اسبريسو', 'espresso'] },
      ] },
      { id: 'energy', name: 'مشروبات طاقة', words: ['مشروب الطاقه', 'مشروب طاقه', 'ريد بول', 'red bull', 'energy drink', 'كودرد', 'مونستر'] },
    ],
  },
  {
    id: 'snacks', name: 'سناكات وحلويات', icon: '🍫',
    groups: [
      { id: 'chips', name: 'شيبس', needGpt: [423], words: ['شيبس', 'chips', 'برينجلز', 'pringles', 'دوريتوس', 'ليز=', 'بفك', 'فشار', 'popcorn'], subs: [
        { id: 'potato', name: 'شيبس بطاطس', words: ['شيبس', 'chips', 'برينجلز', 'pringles', 'ليز='], not: ['دوريتوس', 'tortilla'] },
        { id: 'tortilla', name: 'تورتيلا وذرة', words: ['دوريتوس', 'تورتيلا', 'tortilla', 'بفك', 'ذره'] },
        { id: 'popcorn', name: 'فشار', words: ['فشار', 'popcorn'] },
      ] },
      { id: 'choc', name: 'شوكولاتة', needGpt: [4748, 1876], words: ['شوكولا', 'chocolate', 'كيت كات', 'سنيكرز', 'جالكسي', 'مارس=', 'كيندر', 'kitkat', 'snickers'], not: ['قهوه', 'نسكافيه', 'رقائق', 'مشروب', 'حليب كاكاو', 'موكا', 'حبوب'], subs: [
        { id: 'bars', name: 'ألواح', words: ['كيت كات', 'سنيكرز', 'مارس=', 'kitkat', 'snickers', 'لوح', 'bar='] },
        { id: 'boxes', name: 'علب وهدايا', words: ['علبه', 'هديه', 'box', 'gift', 'تشكيله'] },
        { id: 'dark', name: 'داكنة', words: ['داكن', 'dark'] },
        { id: 'kids', name: 'للأطفال', words: ['كيندر', 'kinder', 'سمارتيز', 'smarties'] },
      ] },
      { id: 'biscuit', name: 'بسكويت وويفر', needGpt: [1876, 4748], words: ['بسكويت', 'biscuit', 'كوكيز', 'cookies', 'ويفر', 'wafer', 'اوريو', 'oreo'], subs: [
        { id: 'cookies', name: 'كوكيز', words: ['كوكيز', 'cookies'] },
        { id: 'wafer', name: 'ويفر', words: ['ويفر', 'wafer'] },
        { id: 'sandwich', name: 'محشي', words: ['اوريو', 'oreo', 'محشي', 'كريمه', 'cream'] },
        { id: 'plain', name: 'سادة وشاي', words: ['شاي', 'دايجستف', 'digestive', 'ماري', 'marie', 'سادة'] },
      ] },
      { id: 'nuts', name: 'مكسرات وتمور', needGpt: [433, 430, 423], words: ['مكسرات', 'فستق', 'كاجو', 'لوز', 'فول سوداني', 'بندق', 'تمر', 'nuts', 'dates', 'almond', 'cashew', 'pistachio'], not: ['حليب لوز', 'شوكولا', 'نوتيلا', 'كريمه', 'حلاوه', 'حبوب', 'موسيلي'], subs: [
        { id: 'dates', name: 'تمور', words: ['تمر', 'dates'] },
        { id: 'nutsmix', name: 'مكسرات مشكلة', words: ['مشكل', 'mix', 'مكسرات'] },
        { id: 'pist', name: 'فستق وكاجو ولوز', words: ['فستق', 'كاجو', 'لوز', 'pistachio', 'cashew', 'almond', 'بندق'] },
        { id: 'peanut', name: 'فول سوداني', words: ['فول سوداني', 'peanut'] },
      ] },
      { id: 'sweets', name: 'حلويات وعلك', needGpt: [4748, 5740], words: ['حلاوه', 'حلوي', 'علك', 'مصاص', 'جيلي', 'candy', 'gum=', 'جيلاتين'], not: ['مشروب'] },
    ],
  },
  {
    id: 'frozen', name: 'مجمدات', icon: '❄️',
    groups: [
      { id: 'fchicken', name: 'دجاج مجمد', words: ['دجاج مجمد', 'دجاج كامل مجمد', 'صدور دجاج مجمد', 'frozen chicken', 'ناجتس', 'nuggets', 'تندرز', 'برجر دجاج'] },
      { id: 'fmeat', name: 'لحوم مجمدة', words: ['لحم مجمد', 'مفروم مجمد', 'برجر لحم', 'كباب مجمد', 'frozen beef', 'frozen meat'] },
      { id: 'fseafood', name: 'أسماك وروبيان مجمد', words: ['سمك مجمد', 'روبيان مجمد', 'فيليه سمك', 'اصابع سمك', 'frozen fish', 'frozen shrimp', 'fish fingers'] },
      { id: 'icecream', name: 'آيس كريم', needGpt: [5788], words: ['ايس كريم', 'ايسكريم', 'ice cream', 'مثلجات'] },
      { id: 'frozenveg', name: 'خضار مجمدة وبطاطس', words: ['خضار مجمد', 'بطاطس مقلي', 'فرايز', 'fries', 'بازلاء مجمد', 'frozen vegetables'] },
      { id: 'ready', name: 'وجبات ومعجنات مجمدة', words: ['مجمد', 'frozen', 'سمبوسه', 'بيتزا', 'سبرنج رول', 'باراتا', 'برك=', 'paratha', 'samosa'], not: ['ايس كريم', 'دجاج', 'لحم', 'سمك', 'روبيان'] },
    ],
  },
  {
    id: 'cleaning', name: 'منظفات ومنزل', icon: '🧽',
    groups: [
      { id: 'laundry', name: 'غسيل الملابس', words: ['مسحوق غسيل', 'غسيل', 'تايد', 'اريال', 'برسيل', 'منعم', 'داوني', 'detergent', 'laundry', 'tide', 'ariel', 'persil', 'downy'], not: ['صحون', 'اطباق'] },
      { id: 'dishes', name: 'غسيل الصحون', words: ['صحون', 'اطباق', 'فيري=', 'fairy', 'dishwash'], not: ['شوكولا'] },
      { id: 'surface', name: 'منظفات أسطح ومعقمات', words: ['منظف', 'كلوركس', 'ديتول', 'معقم', 'مطهر', 'clorox', 'dettol', 'cleaner', 'disinfect', 'معطر جو', 'air freshener'] },
      { id: 'paper', name: 'مناديل وورق', words: ['مناديل', 'كلينكس', 'ورق تواليت', 'ورق مطبخ', 'محارم', 'tissue', 'kleenex', 'toilet roll', 'kitchen roll'] },
      { id: 'bags', name: 'أكياس وقصدير', words: ['اكياس قمامه', 'اكياس نفايات', 'اكياس فريزر', 'اكياس ثلاجه', 'كيس قمامه', 'قصدير', 'نايلون', 'garbage bag', 'foil', 'cling'], not: ['شاي', 'زجاجه', 'مياه'] },
    ],
  },
  {
    id: 'care', name: 'عناية شخصية', icon: '🧴',
    groups: [
      { id: 'hair', name: 'شعر', words: ['شامبو', 'بلسم=', 'زيت شعر', 'كريم شعر', 'shampoo', 'conditioner', 'hair='] },
      { id: 'body', name: 'صابون واستحمام', words: ['صابون', 'شاور', 'غسول', 'soap', 'shower', 'body wash', 'لوشن', 'lotion'], not: ['صحون', 'اطباق', 'فم', 'ملابس'] },
      { id: 'oral', name: 'أسنان', words: ['معجون اسنان', 'فرشاه اسنان', 'غسول فم', 'toothpaste', 'toothbrush', 'mouthwash', 'سنسوداين', 'كولجيت', 'colgate', 'sensodyne'] },
      { id: 'deo', name: 'مزيل عرق', words: ['مزيل عرق', 'مزيل للعرق', 'deodorant', 'antiperspirant', 'body spray'], not: ['شامبو', 'منظف', 'ورق'] },
      { id: 'shave', name: 'حلاقة', words: ['حلاقه', 'شفرات', 'جيليت', 'shaving', 'razor', 'gillette'] },
      { id: 'women', name: 'عناية نسائية', words: ['فوط=', 'اولويز', 'always', 'pads='] },
    ],
  },
  {
    id: 'baby', name: 'أطفال', icon: '🍼',
    groups: [
      { id: 'diapers', name: 'حفاضات ومناديل', words: ['حفاض', 'بامبرز', 'هجيز', 'diaper', 'pampers', 'huggies', 'مناديل مبلله', 'wipes'] },
      { id: 'babyfood', name: 'حليب وأكل أطفال', words: ['حليب اطفال', 'حليب رضع', 'سيريلاك', 'نان=', 'سيميلاك', 'اطعمه اطفال', 'cerelac', 'formula', 'similac'] },
    ],
  },
  {
    id: 'men', name: 'الرجل', icon: '👨',
    groups: [
      { id: 'mperfume', name: 'عطور رجالية', words: ['عطر', 'عطور', 'دهن عود', 'بخور', 'perfume', 'parfum', 'eau de', 'edp', 'edt', 'oud'], not: ['للنساء', 'نسائي', 'women', 'معطر', 'شامبو', 'غسول', 'صابون', 'منظف', 'مزيل', 'سائل', 'ملطف', 'بلسم', 'مطهر', 'معقم'] },
      { id: 'mclothes', name: 'دشاديش وملابس رجالية', words: ['دشداشه', 'دشاديش', 'ثوب رجالي', 'غتره', 'شماغ', 'بشت', 'عقال', 'قميص رجالي', 'بنطلون رجالي', 'تيشيرت رجالي', 'فانيله', 'سروال', 'ملابس رجاليه', "men's", 'mens='], not: ['عطر', 'شامبو', 'مزيل', 'شفرات', 'حلاقه', 'perfume', 'حفاض', 'مروحه'] },
      { id: 'mshave', name: 'حلاقة وعناية باللحية', words: ['حلاقه', 'شفرات', 'جيليت', 'معجون حلاقه', 'جل حلاقه', 'زيت لحيه', 'عنايه باللحيه', 'ماكينه حلاقه', 'تريمر', 'shaving', 'razor', 'gillette', 'beard', 'trimmer', 'shaver', 'aftershave'] },
      { id: 'mcare', name: 'عناية الرجل', words: ['للرجال', 'رجالي', 'men=', 'for men'], not: ['عطر', 'perfume', 'شفرات', 'حلاقه', 'مروحه', 'مساج', 'جلسه'] },
      { id: 'mshoes', name: 'أحذية ونعال رجالية', words: ['نعال رجالي', 'حذاء رجالي', 'جزمه رجالي', 'صندل رجالي', 'men shoes', "men's shoes"] },
      { id: 'mwatch', name: 'ساعات ومحافظ وأقلام', words: ['ساعه رجالي', 'ساعه يد رجالي', 'محفظه رجالي', 'محفظه', 'قلم فاخر', 'كبك', 'سبحه', 'نظاره شمسيه رجالي', 'wallet', 'cufflinks', 'men watch'] },
    ],
  },
  {
    id: 'women', name: 'المرأة', icon: '👩',
    groups: [
      { id: 'wperfume', name: 'عطور نسائية', words: ['عطر', 'عطور', 'دهن عود', 'perfume', 'parfum', 'eau de', 'edp', 'edt', 'مسك'], not: ['للرجال', 'رجالي', 'men=', "men's", 'معطر', 'شامبو', 'غسول', 'صابون', 'منظف', 'مزيل', 'سائل', 'ملطف', 'بلسم', 'مطهر', 'معقم'] },
      { id: 'wmakeup', name: 'مكياج', words: ['مكياج', 'احمر شفاه', 'روج=', 'ماسكارا', 'كحل', 'ايلاينر', 'كريم اساس', 'بودره وجه', 'ظلال', 'طلاء اظافر', 'مناكير', 'قلم حواجب', 'makeup', 'lipstick', 'mascara', 'eyeliner', 'foundation', 'concealer', 'blush', 'eyeshadow', 'nail polish'] },
      { id: 'wskin', name: 'عناية بالبشرة والشعر', words: ['سيروم', 'واقي شمس', 'ماسك', 'مرطب للوجه', 'كريم للوجه', 'كريم وجه', 'زيت شعر', 'صبغه شعر', 'حنا=', 'حناء', 'serum', 'sunscreen', 'hair color', 'hair dye'], not: ['حلاقه', 'للرجال', 'رجالي'] },
      { id: 'wclothes', name: 'عبايات وملابس نسائية', words: ['عبايه', 'عبايات', 'فستان', 'جلابيه', 'دراعه', 'بلوزه', 'تنوره', 'شيله', 'حجاب', 'ملابس نسائيه', 'للسيدات', 'abaya', 'dress', 'blouse', 'skirt', 'hijab'], not: ['عطر', 'شامبو', 'مزيل', 'كريم', 'غسول', 'perfume'] },
      { id: 'wbags', name: 'شنط وإكسسوارات', words: ['شنطه يد', 'حقيبه يد', 'شنطه نسائي', 'حقيبه نسائي', 'اكسسوارات', 'خاتم', 'سوار', 'قلاده', 'اقراط', 'handbag', 'bracelet', 'necklace', 'earrings', 'ring='], not: ['حلاقه', 'شفرات'] },
      { id: 'wcare', name: 'عناية نسائية', words: ['فوط صحيه', 'فوط=', 'اولويز', 'always', 'pads=', 'نسائي', 'للنساء', 'women', 'ماكينه ازاله', 'شمع ازاله', 'wax', 'epilator'], not: ['عطر', 'perfume', 'فستان', 'بلوزه', 'عبايه', 'حذاء', 'ساعه'] },
      { id: 'wshoes', name: 'أحذية نسائية', words: ['حذاء نسائي', 'كعب عالي', 'صندل نسائي', 'women shoes', 'heels'] },
    ],
  },
  {
    id: 'kids', name: 'أطفال', icon: '🍼',
    groups: [
      { id: 'kdiapers', name: 'حفاضات ومناديل', words: ['حفاض', 'بامبرز', 'هجيز', 'مولفكس', 'diaper', 'pampers', 'huggies', 'molfix', 'مناديل مبلله', 'wipes'], not: ['كبار السن', 'adult'] },
      { id: 'kmilk', name: 'حليب وأكل أطفال', words: ['حليب اطفال', 'حليب رضع', 'تركيبه', 'سيريلاك', 'نان=', 'سيميلاك', 'ابتاميل', 'بيبيلاك', 'اطعمه اطفال', 'هريس', 'cerelac', 'formula', 'similac', 'aptamil', 'puree'] },
      { id: 'kcare', name: 'عناية الطفل', words: ['شامبو اطفال', 'زيت اطفال', 'لوشن اطفال', 'كريم حفاض', 'بودره اطفال', 'جونسون بيبي', 'سيباميد بيبي', 'موستيلا', 'baby shampoo', 'baby oil', 'baby lotion', 'diaper cream', 'mustela', "johnson's baby"] },
      { id: 'kfeeding', name: 'رضاعات ولهايات', words: ['رضاعه', 'رضاعات', 'لهايه', 'معقم رضاعات', 'شفاط حليب', 'baby bottle', 'feeding bottle', 'pacifier', 'teether', 'sterilizer', 'breast pump', 'sippy'], not: ['حليب', 'تركيبه', 'formula', 'فوط'] },
      { id: 'kgear', name: 'عربات وكراسي وأسرّة', words: ['عربه اطفال', 'عربيه اطفال', 'كرسي سياره', 'كرسي اطفال', 'سرير اطفال', 'مشايه', 'حامل اطفال', 'stroller', 'car seat', 'crib', 'walker', 'baby carrier', 'high chair', 'playpen'] },
      { id: 'ktoys', name: 'ألعاب', words: ['لعبه', 'العاب', 'دميه', 'باربي=', 'ليغو', 'ليجو', 'بازل=', 'سياره تحكم', 'مكعبات بناء', 'toy', 'toys', 'lego', 'barbie', 'puzzle', 'doll', 'plush'], not: ['العاب فيديو', 'بلايستيشن', 'playstation', 'xbox', 'فرشاه', 'معجون', 'ترفيه'] },
      { id: 'kclothes', name: 'ملابس أطفال', words: ['ملابس اطفال', 'ملابس بناتي', 'ملابس اولادي', 'بيجامه اطفال', 'طقم اطفال', 'ملابس مواليد', 'kids wear', 'baby clothes', 'onesie', 'romper'] },
      { id: 'kschool', name: 'مدرسة وقرطاسية', words: ['شنطه مدرسيه', 'حقيبه مدرسيه', 'مقلمه', 'دفتر', 'دفاتر', 'الوان خشبيه', 'الوان شمعيه', 'تلوين', 'ممحاه', 'مبراه', 'school bag', 'crayons'], not: ['خدمه', 'سياره', 'حواجب'] },
      { id: 'kbikes', name: 'دراجات وسكوترات أطفال', words: ['دراجه اطفال', 'دراجه توازن', 'دراجه ثلاثيه', 'سكوتر اطفال', 'kids bike', 'kids scooter', 'balance bike'] },
    ],
  },
  {
    id: 'beauty', name: 'عطور وتجميل', icon: '💄',
    groups: [
      { id: 'perfume', name: 'عطور وبخور', words: ['عطر', 'عطور', 'بخور', 'دهن عود', 'عود=', 'مسك', 'او دو', 'perfume', 'parfum', 'eau de', 'edp', 'edt', 'oud', 'bakhoor', 'musk'], not: ['معطر جو', 'معطر ملابس', 'منظف', 'شامبو', 'صابون', 'مزيل عرق', 'شامبو', 'غسول', 'صابون', 'منظف', 'مزيل', 'سائل', 'ملطف', 'بلسم', 'مطهر', 'معقم'] },
      { id: 'makeup', name: 'مكياج', words: ['مكياج', 'احمر شفاه', 'روج=', 'ماسكارا', 'كحل', 'ايلاينر', 'كريم اساس', 'بودره وجه', 'بودره مضغوطه', 'ظلال', 'طلاء اظافر', 'مناكير', 'makeup', 'lipstick', 'mascara', 'eyeliner', 'foundation', 'concealer', 'blush', 'eyeshadow', 'nail polish'] },
      { id: 'skin', name: 'عناية بالبشرة', words: ['كريم للوجه', 'كريم وجه', 'مرطب للوجه', 'مرطب للبشره', 'سيروم', 'واقي شمس', 'ماسك', 'مقشر للوجه', 'مقشر الجسم', 'مقشر للجسم', 'تونر', 'serum', 'moisturizer', 'sunscreen', 'spf', 'toner', 'face wash', 'cleanser'], not: ['حلاقه', 'فول', 'لوز', 'بندق', 'فستق'] },
    ],
  },
  {
    id: 'health', name: 'صحة وصيدلية', icon: '💊',
    groups: [
      { id: 'vitamins', name: 'فيتامينات ومكملات', words: ['فيتامين', 'مكمل', 'اوميجا', 'اوميغا', 'كولاجين', 'بروتين بودره', 'واي بروتين', 'vitamin', 'omega', 'collagen', 'supplement', 'whey', 'multivitamin'], not: ['جبن', 'حليب', 'عصير', 'كريم', 'منظف', 'غسول', 'بسكويت', 'حبوب', 'زبادي', 'مشروب', 'شامبو', 'لوشن', 'مرطب', 'سيروم', 'خبز', 'طحين', 'ارز', 'بيض', 'ماء', 'ماسك'] },
      { id: 'firstaid', name: 'إسعافات وأجهزة طبية', words: ['ضماد', 'لاصق جروح', 'كمام', 'مقياس حراره', 'ميزان حراره', 'جهاز ضغط', 'جهاز سكر', 'شاش=', 'plaster', 'bandage', 'thermometer', 'face mask', 'blood pressure', 'glucometer'] },
    ],
  },
  {
    id: 'electronics', name: 'إلكترونيات', icon: '📱',
    groups: [
      { id: 'phones', name: 'جوالات وتابلت', words: ['ايفون', 'iphone', 'جالكسي', 'galaxy', 'جوال', 'هاتف', 'phone', 'ايباد', 'ipad', 'تابلت', 'tablet', 'شاومي', 'xiaomi', 'هواوي', 'huawei', 'ريدمي', 'redmi', 'اوبو', 'oppo', 'هونر', 'honor', 'smartphone'], not: ['كفر', 'شاحن', 'cover', 'case', 'حامل', 'holder', 'سماعه', 'كيبل', 'cable', 'لاصقه', 'protector', 'charger', 'شوكولا', 'حليب', 'فلوتس', 'كاميرا', 'مراقبه', 'دفايه', 'مروحه', 'مكنسه', 'حمايه', 'قلايه'] },
      { id: 'computers', name: 'لابتوبات وكمبيوتر', words: ['لابتوب', 'laptop', 'كمبيوتر', 'computer', 'ماك بوك', 'macbook', 'نوت بوك', 'notebook pc', 'طابعه', 'printer', 'شاشه كمبيوتر', 'monitor', 'راوتر', 'router', 'هارد ديسك', 'فلاش ميموري', 'فلاش ميمورى', 'فلاشه', 'ssd', 'كيبورد', 'keyboard', 'ماوس', 'mouse'], not: ['كيك', 'كيكه'] },
      { id: 'tv', name: 'تلفزيونات وصوتيات', words: ['تلفزيون', 'شاشه', 'tv=', 'television', 'ساوند بار', 'soundbar', 'مسرح منزلي', 'سماعه بلوتوث', 'مكبر صوت', 'speaker', 'رسيفر', 'projector', 'بروجكتر'], not: ['غلايه', 'شاشه حمايه', 'screen protector', 'قلايه', 'مقلاه', 'فرن'] },
      { id: 'gaming', name: 'ألعاب فيديو', words: ['بلايستيشن', 'بلاي ستيشن', 'playstation', 'ps5', 'ps4', 'xbox', 'اكس بوكس', 'نينتندو', 'nintendo', 'جيمنج', 'gaming', 'يد تحكم', 'controller'] },
      { id: 'camera', name: 'كاميرات', words: ['كاميرا', 'camera', 'كانون', 'canon', 'نيكون', 'nikon', 'جو برو', 'gopro', 'درون', 'drone'], not: ['حمايه عدسات', 'حمايه', 'protector'] },
      { id: 'wearables', name: 'ساعات ذكية وسماعات', words: ['ساعه ذكيه', 'smart watch', 'smartwatch', 'ابل واتش', 'apple watch', 'سماعه', 'سماعات', 'headphone', 'earbuds', 'earphone', 'airpods', 'ايربودز'] },
      { id: 'acc', name: 'شواحن وإكسسوارات', words: ['شاحن', 'كيبل', 'باور بانك', 'كفر', 'جراب', 'لاصقه شاشه', 'حامل جوال', 'charger', 'cable', 'power bank', 'case', 'cover', 'screen protector', 'adapter', 'محول'] },
    ],
  },
  {
    id: 'gaming', name: 'ألعاب الفيديو', icon: '🎮',
    groups: [
      { id: 'consoles', name: 'أجهزة ألعاب', words: ['بلايستيشن 5', 'بلايستيشن 4', 'بلاي ستيشن', 'playstation 5', 'ps5 console', 'xbox series', 'اكس بوكس سيريس', 'نينتندو سويتش', 'nintendo switch', 'steam deck', 'rog ally', 'جهاز العاب'], not: ['لعبه', 'game=', 'كفر', 'case', 'حقيبه', 'bag', 'شاحن', 'charger', 'ستاند', 'stand'] },
      { id: 'games', name: 'ألعاب (أقراص ورقمية)', words: ['لعبه ps5', 'لعبه ps4', 'لعبه بلايستيشن', 'لعبه نينتندو', 'لعبه اكس بوكس', 'ps5 game', 'ps4 game', 'switch game', 'xbox game', 'fifa', 'ea sports fc', 'call of duty', 'gta', 'minecraft', 'mario', 'zelda', 'pokemon'] },
      { id: 'controllers', name: 'يدات وإكسسوارات', words: ['يد تحكم', 'ذراع تحكم', 'جويستيك', 'controller', 'dualsense', 'joy-con', 'جوي كون', 'gamepad', 'ستاند شحن', 'charging station'] },
      { id: 'gearpc', name: 'سماعات وكيبوردات وكراسي جيمنج', words: ['جيمنج', 'gaming', 'كرسي العاب', 'كرسي قيمنق', 'قيمنق', 'razer', 'logitech g', 'steelseries', 'hyperx', 'corsair'] },
      { id: 'cards', name: 'بطاقات وشحن', words: ['بطاقه بلايستيشن', 'بطاقه ستيم', 'psn card', 'playstation store', 'steam card', 'xbox gift', 'nintendo eshop', 'gift card', 'بطاقه شحن'] },
    ],
  },
  {
    id: 'appliances', name: 'أجهزة منزلية', icon: '🔌',
    groups: [
      { id: 'kitchenapp', name: 'أجهزة مطبخ صغيرة', words: ['خلاط', 'قلايه', 'غلايه', 'ميكروويف', 'محمصه خبز', 'توستر', 'عجان', 'ماكينه قهوه', 'صانعه قهوه', 'عصاره', 'محضره طعام', 'فرن كهربائي', 'شوايه كهربائيه', 'blender', 'fryer', 'kettle', 'microwave', 'toaster', 'mixer', 'coffee maker', 'juicer', 'food processor'], not: ['علب', 'صحن', 'اكياس'] },
      { id: 'large', name: 'ثلاجات وغسالات', words: ['ثلاجه', 'فريزر', 'غساله', 'نشافه', 'جلايه', 'طباخ', 'refrigerator', 'fridge', 'freezer', 'washing machine', 'dryer', 'dishwasher', 'cooker'], not: ['اكياس', 'كبسولات', 'منظف', 'اقراص', 'مسحوق', 'معطر', 'ملح', 'cleaner', 'tablets', 'بخاخ'] },
      { id: 'climate', name: 'مكيفات ومراوح', words: ['مكيف', 'مروحه', 'دفايه', 'مبرد هواء', 'منقي هواء', 'مرطب هواء', 'air conditioner', 'fan=', 'heater', 'air purifier', 'humidifier', 'cooler'] },
      { id: 'cleaningapp', name: 'مكانس ومكاوي', words: ['مكنسه', 'مكوي', 'مكواه', 'بخار', 'vacuum', 'iron=', 'steamer', 'روبوت تنظيف'] },
      { id: 'healthdev', name: 'أجهزة صحية', words: ['جهاز قياس', 'ميزان حراره', 'جهاز ضغط', 'جهاز تبخير', 'ميزان شخصي'] },
      { id: 'babygear', name: 'أجهزة ومستلزمات الأطفال', words: ['مضخه حليب', 'شفاط حليب', 'معقم رضاعات', 'مسخن رضاعات'] },
      { id: 'personalapp', name: 'أجهزة عناية شخصية', words: ['استشوار', 'سشوار', 'مجفف شعر', 'مكواه شعر', 'ماكينه حلاقه', 'ماكينه ازاله', 'hair dryer', 'straightener', 'trimmer', 'shaver', 'epilator', 'فرشاه اسنان كهربائيه'] },
    ],
  },
  {
    id: 'household', name: 'منزل ومطبخ', icon: '🍳',
    groups: [
      { id: 'cookware', name: 'أواني الطبخ', words: ['قدر=', 'قدور', 'طاوه', 'مقلاه', 'طقم طبخ', 'صينيه', 'cookware', 'pan=', 'pot=', 'tray'], not: ['هوائيه', 'كهربائي'] },
      { id: 'tableware', name: 'صحون وأكواب', words: ['صحن', 'صحون', 'اكواب', 'كوب=', 'فناجين', 'ملاعق', 'طقم صحون', 'دله', 'ترمس', 'plate', 'mug', 'cup=', 'cutlery', 'flask'], not: ['نودلز', 'شعيريه', 'اندومي', 'غسيل', 'منظف', 'سائل'] },
      { id: 'storage', name: 'تخزين وتنظيم', words: ['علب=', 'حافظه', 'منظم', 'سله=', 'container', 'organizer', 'storage'], not: ['فاصوليا', 'مقرمشات', 'بهارات', 'صلصه', 'اكياس', 'فواكه='] },
      { id: 'bedding', name: 'مفارش ومناشف', words: ['مفرش', 'شرشف', 'لحاف', 'بطانيه', 'مخده', 'وساده', 'منشفه', 'مناشف', 'فوطه حمام', 'bed sheet', 'duvet', 'blanket', 'pillow', 'towel'], not: ['منديل', 'مناديل', 'ورق', 'ورقه', 'tissue', 'paper', 'تنظيف'] },
      { id: 'furniture', name: 'أثاث وديكور', words: ['طاوله', 'كرسي', 'كنب', 'رف=', 'سجاد', 'سجاده', 'ستاره', 'برواز', 'مرايه', 'مزهريه', 'table', 'chair', 'sofa', 'shelf', 'rug=', 'carpet', 'mirror', 'vase', 'decor'], not: ['موقد', 'مروحه', 'شعله', 'ملح', 'سكر', 'زيت'] },
      { id: 'lighting', name: 'إضاءة وكهرباء', words: ['لمبه', 'اضاءه', 'ابجوره', 'ثريا', 'مصباح', 'كشاف', 'افياش', 'توصيله كهرباء', 'bulb', 'lamp', 'extension'], not: ['تلفزيون', 'شاشه', 'بعوض', 'حشرات'] },
      { id: 'tools', name: 'عدد وأدوات', words: ['مفك', 'دريل', 'عده=', 'شنطه عده', 'مطرقه', 'منشار', 'بطاريه', 'شريط قياس', 'tool=', 'tools', 'drill', 'screwdriver', 'battery', 'batteries'], not: ['احتياطيه', 'power bank', 'مل امبير'] },
      { id: 'garden', name: 'حديقة وشواء', words: ['حديقه', 'زرع', 'نباتات', 'خرطوم', 'شوايه', 'منقله', 'فحم', 'garden', 'plant', 'hose', 'bbq', 'grill', 'charcoal'], not: ['كهربائي', 'منظف', 'معجون', 'اسنان', 'مقلاه', 'قلايه', 'نكهه', 'صلصه', 'بهار', 'دجاج', 'لحم', 'شيبس'] },
    ],
  },
  {
    id: 'fashion', name: 'ملابس وأحذية', icon: '👕',
    groups: [
      { id: 'men', name: 'ملابس رجالية', words: ['دشداشه', 'ثوب رجالي', 'غتره', 'شماغ', 'بشت', 'قميص رجالي', 'بنطلون رجالي', 'تيشيرت رجالي', 'رجالي', 'للرجال', 'men=', "men's", 'mens='], not: ['عطر', 'ساعه', 'حذاء', 'جزمه', 'نعال', 'شنطه', 'محفظه', 'شامبو', 'مزيل', 'perfume', 'ماكينه', 'شفرات', 'حلاقه', 'جيليت', 'غسول', 'كريم', 'لوشن', 'بخاخ', 'فيتامين', 'edt', 'edp'] },
      { id: 'women', name: 'ملابس نسائية', words: ['عبايه', 'فستان', 'جلابيه', 'بلوزه', 'تنوره', 'شيله', 'حجاب', 'نسائي', 'للنساء', 'women', "women's", 'dress', 'abaya', 'blouse', 'skirt'], not: ['عطر', 'ساعه', 'حذاء', 'جزمه', 'شنطه', 'حقيبه', 'perfume', 'شامبو', 'فوط', 'ماكينه', 'مزيل', 'عرق', 'طبي', 'شفرات', 'حلاقه', 'مرطب', 'كريم', 'غسول', 'لوشن', 'فيتامين', 'edt', 'edp'] },
      { id: 'kids', name: 'ملابس أطفال', words: ['ملابس اطفال', 'ملابس بناتي', 'ملابس اولادي', 'بيجامه اطفال', 'طقم اطفال', 'kids wear', 'boys', 'girls', 'baby clothes', 'onesie', 'romper'], not: ['حذاء', 'لعبه'] },
      { id: 'basics', name: 'ملابس داخلية ونوم', words: ['بيجامه', 'ملابس داخليه', 'فانيله', 'سروال', 'جوارب', 'pajama', 'underwear', 'socks', 'boxer', 'lingerie'], not: ['حفاض', 'diaper'] },
      { id: 'shoes', name: 'أحذية', words: ['حذاء', 'احذيه', 'جزمه', 'نعال', 'صندل', 'shoe', 'shoes', 'sneaker', 'sandal', 'slipper', 'boots'], not: ['شوكولا', 'رف احذيه', 'منظم احذيه', 'مجفف', 'ملمع', 'معطر', 'مناديل', 'مطهر', 'كيس'] },
      { id: 'bags', name: 'شنط ومحافظ', words: ['شنطه', 'حقيبه', 'محفظه', 'backpack', 'handbag', 'wallet', 'luggage'], not: ['شنطه عده', 'اكياس', 'شاي', 'تلفزيون', 'حقيبه تبريد', 'زجاجه', 'مياه'] },
      { id: 'watches', name: 'ساعات ونظارات ومجوهرات', words: ['ساعه يد', 'ساعه رجالي', 'ساعه نسائي', 'نظاره', 'نظارات', 'خاتم', 'سوار', 'قلاده', 'اقراط', 'watch=', 'sunglasses', 'ring=', 'bracelet', 'necklace', 'earrings'], not: ['ساعه ذكيه', 'smart watch'] },
    ],
  },
  {
    id: 'toys', name: 'ألعاب ومستلزمات أطفال', icon: '🧸',
    groups: [
      { id: 'toys', name: 'ألعاب', words: ['لعبه', 'العاب', 'دميه', 'باربي=', 'ليغو', 'ليجو', 'بازل=', 'سياره تحكم', 'مكعبات بناء', 'toy', 'toys', 'lego', 'barbie', 'puzzle', 'doll', 'plush'], not: ['العاب فيديو', 'بلايستيشن', 'playstation', 'xbox', 'ترفيه', 'فرشاه', 'معجون'] },
      { id: 'babygear', name: 'عربات وكراسي أطفال', words: ['عربه اطفال', 'عربيه اطفال', 'كرسي سياره', 'كرسي اطفال', 'سرير اطفال', 'مشايه', 'حامل اطفال', 'stroller', 'car seat', 'crib', 'walker', 'baby carrier', 'high chair', 'playpen'] },
      { id: 'feeding', name: 'رضاعات وتغذية', words: ['رضاعه', 'رضاعات', 'لهايه', 'مصاصه اطفال', 'معقم رضاعات', 'شفاط حليب', 'baby bottle', 'feeding bottle', 'pacifier', 'teether', 'sterilizer', 'breast pump', 'sippy'], not: ['زجاجه مياه', 'ماء', 'water', 'حليب', 'تركيبه', 'مروحه', 'formula'] },
    ],
  },
  {
    id: 'sports', name: 'رياضة وكشتات', icon: '⚽',
    groups: [
      { id: 'fitness', name: 'لياقة وأجهزة رياضية', words: ['دامبل', 'اوزان=', 'جهاز مشي', 'سير مشي', 'دراجه ثابته', 'يوجا', 'يوغا', 'حبل نط', 'dumbbell', 'treadmill', 'yoga', 'kettlebell', 'fitness', 'gym='] },
      { id: 'bikes', name: 'دراجات وسكوترات', words: ['دراجه', 'سيكل', 'سكوتر', 'سكيت', 'bike', 'bicycle', 'scooter', 'skate'] },
      { id: 'camping', name: 'كشتات ورحلات', words: ['خيمه', 'كشته', 'تخييم', 'كرسي رحلات', 'فرشه', 'مخيم', 'tent', 'camping', 'cooler box', 'sleeping bag'] },
      { id: 'balls', name: 'كرات ورياضات', words: ['كره قدم', 'كره سله', 'كره طائره', 'مضرب تنس', 'مضرب بادل', 'مضرب ريشه', 'تنس', 'بادل=', 'football', 'basketball', 'tennis', 'padel', 'racket'] },
    ],
  },
  {
    id: 'stationery', name: 'قرطاسية ومكتب', icon: '✏️',
    groups: [
      { id: 'school', name: 'أدوات مدرسية', words: ['قلم', 'اقلام', 'دفتر', 'دفاتر', 'مقلمه', 'ممحاه', 'مبراه', 'مسطره', 'الوان خشبيه', 'الوان شمعيه', 'الوان مائيه', 'تلوين', 'شنطه مدرسيه', 'pen=', 'pencil', 'notebook', 'eraser', 'crayons', 'markers', 'school bag'], not: ['خدمه', 'سياره', 'حواجب', 'شفاه'] },
      { id: 'office', name: 'مستلزمات مكتب', words: ['ورق طباعه', 'ورق a4', 'a4', 'دباسه', 'ملف=', 'ملفات', 'حبر طابعه', 'شريط لاصق', 'stapler', 'folder', 'ink=', 'toner cartridge', 'tape='], not: ['لاصق جروح', 'حفاض'] },
      { id: 'books', name: 'كتب', words: ['كتاب', 'كتب=', 'روايه', 'قصص', 'book=', 'books', 'novel'], not: ['كتاب طبخ'] },
    ],
  },
  {
    id: 'auto', name: 'سيارات', icon: '🚗',
    groups: [
      { id: 'carcare', name: 'زيوت وعناية سيارات', words: ['زيت محرك', 'زيت سياره', 'شامبو سيارات', 'ملمع سيارات', 'engine oil', 'motor oil', 'car wash', 'car shampoo'] },
      { id: 'caracc', name: 'إكسسوارات سيارات', words: ['للسياره', 'للسيارات', 'سياره=', 'حامل جوال سياره', 'كاميرا سياره', 'شاحن سياره', 'اطار سياره', 'اطارات', 'كفرات', 'car charger', 'dash cam', 'tyre', 'tire', 'car='], not: ['سياره تحكم', 'لعبه', 'كرسي سياره', 'car seat', 'خدمه', 'فحص'] },
    ],
  },
  {
    id: 'pets', name: 'حيوانات أليفة', icon: '🐱',
    groups: [
      { id: 'cats', name: 'قطط', words: ['قطط', 'قطه', 'cat=', 'cat food', 'whiskas', 'ويسكاس', 'رمل قطط'] },
      { id: 'dogs', name: 'كلاب وطيور وأسماك زينة', words: ['كلاب', 'كلب=', 'dog=', 'طيور', 'bird=', 'اسماك زينه', 'حوض سمك', 'aquarium'] },
    ],
  },
];

/** Care and cleaning words: a food group never takes these ("غسول جسم ببروتين الحليب" is not milk). */
const NOT_FOOD_WORDS = ['غسول', 'شامبو', 'صابون', 'لوشن', 'بلسم', 'معطر', 'منظف', 'مزيل', 'سائل غسيل', 'مسحوق غسيل', 'كريم للوجه', 'كريم للجسم', 'كريم اليدين', 'مرطب', 'ماسك', 'مقشر', 'جل استحمام', 'زيت شعر', 'عطر', 'مكياج', 'احمر شفاه', 'معجون اسنان', 'طعام قطط', 'اكل قطط', 'طعام كلاب', 'shampoo', 'lotion', 'soap', 'body wash'];
const FOOD_GROUPS = new Set(DEPARTMENTS.filter((d) => ['fresh', 'meat', 'seafood', 'dairy', 'bakery', 'pantry', 'drinks', 'snacks', 'frozen'].includes(d.id)).flatMap((d) => d.groups));
/** Regex of words to keep out when browsing food groups (one filter for the whole query, to keep the URL short). */
export function foodGuard(groups: Group[]): string | null {
  return groups.some((g) => FOOD_GROUPS.has(g)) ? notRegex(NOT_FOOD_WORDS) : null;
}

/**
 * Two worlds (Fawaz 2026-12-21): the site opens on everyday consumer goods and food; a second, small world
 * holds the main devices only (phones, computers, TVs, consoles, appliances). Accessories, clothing,
 * furniture and toys stay in the database but are hidden for now. 'all' = every group of that department.
 */
export type World = 'basics' | 'devices';
const WORLD_GROUPS: Record<World, Record<string, string[] | 'all'>> = {
  basics: {
    fresh: 'all', meat: 'all', seafood: 'all', dairy: 'all', bakery: 'all', pantry: 'all', drinks: 'all', snacks: 'all', frozen: 'all',
    // Fawaz 2026-12-22: one «أطفال» department (no second «الطفل»), and no «الرجل»/«المرأة» here: their consumer
    // groups (shaving, women's care, skin) are already under «عناية شخصية» and «عطور وتجميل».
    cleaning: 'all', care: 'all', kids: ['kdiapers', 'kmilk', 'kcare'], health: 'all', beauty: ['makeup', 'skin'], pets: 'all',
  },
  devices: { electronics: ['phones', 'computers', 'tv'], gaming: ['consoles'], appliances: ['large', 'kitchenapp', 'climate', 'cleaningapp', 'personalapp', 'healthdev', 'babygear'], fashion: ['men', 'women', 'kids', 'basics', 'shoes'], perfumes: 'all', toys: ['toys'] },
};
export const WORLDS: { id: World; name: string; icon: string }[] = [
  { id: 'basics', name: 'الاستهلاكي', icon: 'cart' },
  { id: 'devices', name: 'غير الاستهلاكي', icon: 'cellphone' },
];
/**
 * Devices are found by their Google category, not by words: words mix up "جالكسي" ice cream with Galaxy
 * phones and "اوبو" perfume with Oppo. Accessories have their own Google categories, so they stay out.
 */
const DEVICE_GPT: Record<string, number[]> = {
  'electronics/phones': [267, 4745], // mobile phones, tablets
  'electronics/computers': [328, 325], // laptops, desktops
  'electronics/tv': [404],
  'gaming/consoles': [1294],
  'appliances/large': [686, 2706, 680, 683], // fridges, laundry, dishwashers, ovens
  'appliances/kitchenapp': [730],
  'appliances/climate': [1626],
  'appliances/cleaningapp': [619],
  // Fawaz 2026-12-22: devices found among consumer goods move here (hair dryers, shavers, clippers, straighteners,
  // curlers, epilators, power flossers, skin brushes, massagers; thermometers, blood pressure and sugar meters,
  // nebulizers, scales, heating pads, canes; breast pumps, bottle sterilisers, baby baths, potty seats, nursing pillows).
  'appliances/personalapp': [490, 532, 533, 3407, 488, 4510, 6715, 6260, 543596],
  // Fawaz 2026-12-22 ("صحه غير استهلاكي"): medical supports and braces, cast protectors and pillboxes too.
  'appliances/healthdev': [501, 495, 4552, 500, 2246, 6205, 5165, 523, 6206, 3777, 4248, 3111, 5295, 500009, 3688, 6285, 5551, 7317, 5071, 5690, 5166, 6929, 7220, 505669, 524, 5072, 4211, 7404, 543595, 543597, 471, 5663, 500060, 516, 493, 6560, 7495, 4313],
  // Fawaz 2026-12-22 ("اطفال غير استهلاكي"): bottles, sippy cups, nipples, pacifiers, bibs, changing mats, wet bags too.
  // The parent category "Nursing & Feeding" (561) is not listed: it also holds baby milk and food (562), which are consumer goods.
  'appliances/babygear': [565, 5296, 505366, 4679, 5298, 552, 564, 6950, 543636, 5630, 566, 2125, 5628, 6971, 7016, 5253, 550, 6290, 7234, 503762, 8075, 6952, 5629, 502999, 4768, 7200, 7001, 5843, 7309],
  // Fawaz 2026-12-21: clothing and shoes are basics of the non-consumer world; bags, jewellery and other accessories wait.
  // Fawaz 2026-12-21: kids' toys join the non-consumer world (Toys & Games, 1239).
  'toys/toys': [1239],
  'fashion/men': [1604], 'fashion/women': [1604], 'fashion/kids': [1604], 'fashion/basics': [213, 208], 'fashion/shoes': [187],
};
/** Google files men's, women's and children's clothes together, so the four chips showed one same list (audit 2026-12-25): the name tells them apart. */
const DEVICE_NAMED: Record<string, string> = {
  'fashion/men': '(رجال|(^| )men)',
  'fashion/women': '(نسائ|نساء|سيدات|حريمي|عبايه|فستان|women)',
  'fashion/kids': '(اطفال|طفل|اولاد|بنات|بناتي|رضع|سنوات|سنه|kids|boys|girls|baby)',
};
/** Perfumes sit with the non-consumer goods (Fawaz 2026-12-21), found by their Google category (479). */
/** Makeup too (Fawaz 2026-12-22, "عطور وتجميل ... غير استهلاكية"): makeup (lips, eyes, face, removers), nail polish and
 * nail care, cosmetic tools and mirrors. Skin and hair care stay consumer. */
const MAKEUP_WORDS = ['احمر شفاه', 'روج', 'ماسكارا', 'ايلاينر', 'كحل', 'ظلال عيون', 'ظلال العيون', 'طلاء اظافر', 'مناكير', 'فاونديشن', 'كونسيلر', 'بلاشر', 'بلشر', 'هايلايتر', 'برايمر', 'ملمع شفاه', 'محدد شفاه', 'محدد عيون', 'قلم حواجب', 'بودره مضغوطه', 'مكياج', 'lipstick', 'mascara', 'eyeliner', 'foundation', 'concealer', 'nail polish', 'lip gloss', 'makeup'];
const PERFUMES: Department = {
  id: 'perfumes', name: 'عطور ومكياج', icon: 'spray',
  groups: [
    { id: 'all', name: 'عطور رجالية ونسائية', words: DEPARTMENTS.find((d) => d.id === 'beauty')!.groups.find((g) => g.id === 'perfume')!.words, gpt: [479] },
    { id: 'makeup', name: 'مكياج وأظافر', words: MAKEUP_WORDS, gpt: [477, 478, 2619, 476] },
  ],
};
/**
 * Removed from the site for good (Fawaz 2026-12-25): all drinks (Google 413, with water, tea, coffee, milk), all
 * spices (4608, with salt) and sauces (the sauce kinds of 427: honey, olives, pickles, tahini, syrup and dessert
 * toppings stay), plus stock cubes (Soups & Broths 2423 whose name says stock). Baby milk, yoghurt and cheese stay.
 */
export const REMOVED_GPT = [413, 4608,
  6772, 6905, 5763, 5762, 6782, 4614, 2018, 500074, 1568, 1387, 5759, 6203, 500075, 1969, 4615, 4616, 500089, 6783, 500105, 6246];
export const REMOVED_NAMED = [{ gpt: 2423, name: '(مرق|مكعب|stock|bouillon)' }];
const REMOVED_DEPTS = new Set(['drinks']), REMOVED_GROUPS = new Set(['pantry/spices']);
const worldDepts = (w: World): Department[] =>
  Object.entries(WORLD_GROUPS[w]).flatMap(([id, gs]) => {
    const d = id === 'perfumes' ? PERFUMES : DEPARTMENTS.find((x) => x.id === id);
    if (!d || REMOVED_DEPTS.has(d.id)) return [];
    const groups = (gs === 'all' ? d.groups : d.groups.filter((g) => gs.includes(g.id))).filter((g) => !REMOVED_GROUPS.has(`${d.id}/${g.id}`));
    for (const g of groups) if (DEVICE_GPT[`${d.id}/${g.id}`]) { g.gpt = DEVICE_GPT[`${d.id}/${g.id}`]; g.named = DEVICE_NAMED[`${d.id}/${g.id}`]; }
    return [{ ...d, groups }];
  });
export const WORLD_DEPARTMENTS: Record<World, Department[]> = { basics: worldDepts('basics'), devices: worldDepts('devices') };
/** Departments shown on the site, both worlds (hidden groups left out). */
export const ACTIVE_DEPARTMENTS = [...WORLD_DEPARTMENTS.basics, ...WORLD_DEPARTMENTS.devices];
export const worldOf = (deptId: string): World => (WORLD_DEPARTMENTS.devices.some((d) => d.id === deptId) ? 'devices' : 'basics');

const GROUP_KEY = new Map(DEPARTMENTS.flatMap((d) => d.groups.map((g) => [g, `${d.id}/${g.id}`] as const)));
/** The tag stored on products for this group (products.tags, filled by the database from group_rules). */
export const groupKey = (g: Group) => GROUP_KEY.get(g) ?? g.id;

const SHOWN_TAGS = new Set(ACTIVE_DEPARTMENTS.flatMap((d) => d.groups.map(groupKey)));
const DEVICE_TAGS = new Set(WORLD_DEPARTMENTS.devices.flatMap((d) => d.groups.map(groupKey)));
/** Google categories hidden for now: accessories, clothing, furniture, toys, decor, books, games software, tools… */
/**
 * Google categories shown on the site (Fawaz 2026-12-21: essentials only, no accessories or secondary goods).
 * Consumer side: food and drinks, health, personal care, baby essentials, cleaning, laundry, paper, bin bags,
 * pest control, pet food and litter. Non-consumer side: the device groups above, clothing, shoes, perfume, toys.
 * Everything else filed by Google (decor, kitchenware, party goods, phone and camera accessories, games,
 * monitors, books...) stays in the database but is hidden.
 */
/** Google categories of the consumer world (food, drinks, health, personal care, baby, cleaning, paper, pets). */
export const CONSUMER_GPT = [
  413, 422, 491, 2915, // beverages, food, health care, personal care
  4678, 5252, 548, 562, 6952, // baby bathing, health, diapering, food and formula, potty
  2374, 623, 2530, 627, 728, 4516, // bin bags, cleaning, paper, laundry, pest control, waste
  4990, 4993, 3367, 4999, 5002, 3530, 5011, 5024, // pet food, treats, cat litter
];
const SHOWN_GPT = new Set([
  413, 422, 491, 2915, // beverages, food, health care, personal care
  4678, 5252, 548, 562, 6952, // baby bathing, health, diapering, food and formula, potty
  2374, 623, 2530, 627, 728, 4516, // bin bags, cleaning, paper, laundry, pest control, waste
  4990, 4993, 3367, 4999, 5002, 3530, 5011, 5024, // pet food, treats, cat litter
  ...Object.values(DEVICE_GPT).flat(),
]);
/**
 * Shown: a product filed under a shown Google category, or (not filed yet) with a shown group tag or no tags.
 */
export const isShown = (tags?: string[] | null, gptPath?: number[] | null) =>
  gptPath?.some((id) => REMOVED_GPT.includes(id)) ? false : gptPath?.length ? gptPath.some((id) => SHOWN_GPT.has(id)) : !!tags?.length && tags.some((t) => SHOWN_TAGS.has(t));
/** In the non-consumer world: filed under a device, clothing, shoes, perfume or toy Google category. */
const DEVICE_WORLD_GPT = new Set([...Object.values(DEVICE_GPT).flat(), ...PERFUMES.groups.flatMap((g) => g.gpt!)]);
export const inDeviceWorld = (gptPath?: number[] | null) => !!gptPath?.some((id) => DEVICE_WORLD_GPT.has(id));
/** Non-consumer Google categories (devices, clothing, shoes, perfume, toys): kept out of every consumer list. */
/** Also kept out of consumer lists, and hidden for now: ironing boards, bins, drying racks, laundry baskets, buckets, cosmetic lenses. */
const NOT_CONSUMER_HIDDEN = [633, 637, 2677, 634, 6437, 2923,
  // Fawaz 2026-12-22 ("العناية كله غير استهلاكي"): personal-care tools are not consumer goods: combs and hair brushes,
  // makeup brushes and sponges, nail clippers, tweezers, nail and foot files, false lashes and nails, nail art kits,
  // cosmetic gift sets, bath sponges and brushes, tongue scrapers.
  487, 3025, 4106, 2828, 2656, 2734, 7190, 2761, 4218, 5975, 6069, 2875, 2876, 6441, 499992, 6331, 2681,
  // Second audit 2026-12-22: curling irons, razor and clipper parts, styling and colouring accessories, shower caps and visors,
  // toothpaste squeezers, toothbrush covers, appliance and contraceptive cases, laundry bags, ironing covers, fabric shavers, garment shields.
  489, 6842, 531, 6018, 5977, 4049, 7082, 5154, 6920, 505367, 7002, 5085, 4656, 5705, 7457, 6455];
/** The devices world's own Google categories (hidden ones left out). */
export const DEVICE_WORLD_LIST = [...DEVICE_WORLD_GPT];
export const DEVICE_WORLD_IDS = [...DEVICE_WORLD_GPT, ...NOT_CONSUMER_HIDDEN];
/**
 * In the consumer world (Fawaz 2026-12-21: "جميع المنتجات الغير استهلاكية الغيها من قسم الاستهلاكي"): filed under a
 * consumer Google category and under no non-consumer one (perfume sits under personal care in Google's tree).
 * Products not filed yet wait for the classifier: word tags put toys, shoes and phones in food groups.
 */
export const inConsumerWorld = (gptPath?: number[] | null) =>
  !!gptPath?.some((id) => CONSUMER_GPT.includes(id)) && !gptPath.some((id) => DEVICE_WORLD_IDS.includes(id));
/** For word-picked consumer lists (home shelves, essentials, co-ops, store pages): only products filed as consumer goods. */
const PERFUME_RE = /(^|\s)(عطر|عطور|بخاخ عطر|او دو|أو دو)(\s|$)|perfume|parfum|eau de (toilette|parfum)|\bedp\b|\bedt\b/i;
/** Perfume by its name (Fawaz 2026-12-22: perfume is non-consumer); "معطر" (air freshener, softener) is not perfume. */
export const isPerfumeName = (name?: string) => !!name && PERFUME_RE.test(name);
/** Devices and gear by name, when the Google category missed them ("جهاز تدليك", "كرسي متحرك", "عدسات لاصقة"). */
export const NOT_CONSUMER_NAME = '(^| )جهاز |كهربائي|كرسي متحرك|ميزان (شخصي|ديجيتال|الكتروني|قياس)|سوار تتبع|نظارات? (للقراءه|شمسيه|بدون)|عدسات (لاصقه|ملونه|تجميليه)|wheelchair|massager|احمر شفاه|ماسكارا|ايلاينر|ظلال (ال)?عيون|طلاء (ال)?اظافر|فاونديشن|كونسيلر|lipstick|mascara|eyeliner|nail polish|(^|\\| )عدسات |لهايه|عضاضه|شياله|غطاء الرضاعه|دبابيس تثبيت|حصيره غيار|مريله|مطاره|كاميرا|وساده (طبيه|تدليك|مساج|دعم|محيطيه|سيليكون|ايليت)|كرسي|مشط|منشفه (للاطفال|الاستحمام|بقبعه|شعر|المواليد|اطفال|بغطاء|بقلنسوه|استحمام للاطفال)|طقم مناشف|(لعبه|العاب)[^|]{0,25}(الاستحمام|للاستحمام|الحمام|حوض)|العاب (حيوانات|مركبات|المطاطيه)|(منظم|سله تخزين|حقيبه|علاقه تجفيف وتخزين) العاب|علاقه العاب|ميزان جسم|قاتل (لل)?ناموس|زمزميه|المنشفه ذو|مقص |ترمومتر|مقياس حراره|ميزان (حراره|الحراره|درجه|الاطفال)|حافظه (اطقم|تقويم|تبريد)|حقيبه لحفظ|كتاب|ابريق|علاقه ملابس|لعبه (الاستحمام|بط)|^لعبه|كوب زجاجي|براوني مقلاه|جهازقاتل|قابل(ه)? (لاعاده )?(ال|ل)شحن|بالموجات الصوتيه|ميزان رقمي|راس دش|مبخره|ملمع الاطارات|قاتل (ال)?(حشرات|بعوض)|insect killer|صاعق|سجاده|صندل استحمام|حمام مغربي|هيدرافيشل|باقه |بدكير|^احصل|بروتين (فرد )?(لل)?شعر|صبغ جذور|سشوار|مساج الانسجه|تنظيف بشره|نظيف بشره|( |^)لدى |موزع حبوب|لتنظيم الادويه|قبعه|حامل شفرات|صندوق تلوين|spin smile|(^| )scale( |$)';
const NOT_CONSUMER_RE = new RegExp(NOT_CONSUMER_NAME, 'i');
const REFILL_RE = /تعبئه|تعبئة|غيار|رؤوس|refill/i;
const normName = (s: string) => s.toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
export const isGearName = (name?: string) => !!name && NOT_CONSUMER_RE.test(normName(name)) && !REFILL_RE.test(name);
export const consumerOk = (gptPath?: number[] | null, name?: string) =>
  // Not filed yet = not shown on the consumer side (Sheeel's calculators and BBQ tongs had no category yet).
  !isPerfumeName(name) && !isGearName(name) && inConsumerWorld(gptPath);
/** Services and vouchers (massage, facials, salon visits "لدى ..."), not products: never shown. */
const SERVICE_RE = /(^|\s)(لدى|مساج|جلسة|جلسات|هيدرافيشل|صالون|سبا)(\s|$)|\b(spa|salon)\b|حمام مغربي|لمدة \d+ دقيقة/i;
export const isService = (name: string) => SERVICE_RE.test(name);
export const isDevice = (tags?: string[] | null) => !!tags?.some((t) => DEVICE_TAGS.has(t));

export const findDepartment = (id: string) => ACTIVE_DEPARTMENTS.find((d) => d.id === id);

/** Fresh food departments and their Google categories (fruit & veg 430, meat 4628, seafood 4629, dairy 428 + eggs 4627,
 * fresh milk 418 and laban 6797, which Google files under beverages). Every food department needs a food or drink
 * category (food 422, drinks 413): a skin oil showed under «مواد غذائية أساسية» (Fawaz 2026-12-22). */
const DEPT_GPT: Record<string, number[]> = { fresh: [430], meat: [4628], seafood: [4629], dairy: [428, 4627],
  bakery: [422], pantry: [422], drinks: [413], snacks: [422], frozen: [422, 413] };
/** Exact paths of products filed no finer than "food", "drinks", "personal care"...: there the group's words decide. */
const BROAD: Record<string, string> = { 'pantry/oil': '', 'pantry/sugar': '', 'snacks/choc': '', // an ingredient word, not the product
  meat: '{412,422}', seafood: '{412,422}', dairy: '{412,422}', bakery: '{412,422}', pantry: '{412,422}', drinks: '{412,413}',
  snacks: '{412,422}', frozen: '{412,422}', care: '{469,2915}', beauty: '{469,2915}', health: '{469,491}', 'cleaning/paper': '{469,2915}' };

/** One way into a group: filed under `cats`, or found by the group's words (`tag`) and filed under `need`. */
type Clause = { cats?: number[]; tag?: string; need?: number[]; path?: string; has?: string; not?: string; kg?: boolean };
function groupClauses(g: Group): Clause[] {
  const key = groupKey(g), dept = key.split('/')[0], c = GROUP_CATS[key];
  // Fruit and vegetables need a stated weight (Fawaz 2026-12-22).
  const kg = dept === 'fresh' || undefined;
  const out: Clause[] = [];
  if (c?.cats) out.push({ cats: c.cats, not: c.catsNot && notRegex(c.catsNot), kg });
  out.push({ tag: key, need: c?.need ?? g.needGpt ?? DEPT_GPT[dept] ?? CONSUMER_GPT, kg });
  const broad = BROAD[key] ?? BROAD[dept];
  if (broad) out.push({ tag: key, path: broad, kg });
  return out;
}
/** Words that keep a product out of a group however it was found. */
const groupNever = (g: Group) => {
  const words = [...(GROUP_CATS[groupKey(g)]?.not ?? []), ...(NOT_IN_DEPT[groupKey(g).split('/')[0]] ?? [])];
  return words.length ? notRegex(words) : null;
};
/** The `catsWith` way in: the group's `not` does not apply to it (it has its own). */
const withClause = (g: Group): Clause[] => {
  const w = GROUP_CATS[groupKey(g)]?.catsWith;
  return w ? [{ cats: w.cats, has: notRegex(w.words), not: w.not && notRegex(w.not) }] : [];
};
const clauseText = (c: Clause) => `and(${[
  c.cats && `gpt_path.ov.{${c.cats.join(',')}}`, c.tag && `tags.cs.{${c.tag}}`, c.need && `gpt_path.ov.{${c.need.join(',')}}`,
  c.path && `gpt_path.eq.${c.path}`, c.has && `search_norm.imatch."${c.has}"`, c.not && `search_norm.not.imatch."${c.not}"`, c.kg && 'match_key.like.*kgx*',
].filter(Boolean).join(',')})`;
/**
 * PostgREST `or` filter: a product is in any of the groups (columns gpt_path, tags, search_norm, match_key).
 * Groups that share the same `not` are written once, to keep the address short: Supabase sends it back in a header.
 */
export function groupsFilter(groups: Group[]): string {
  const byNot = new Map<string | null, Clause[]>();
  for (const g of groups) {
    const n = groupNever(g);
    byNot.set(n, [...(byNot.get(n) ?? []), ...groupClauses(g)]);
    if (withClause(g).length) byNot.set(null, [...(byNot.get(null) ?? []), ...withClause(g)]);
  }
  return [...byNot].map(([n, cs]) => {
    const any = cs.map(clauseText).join(',');
    return n ? `and(search_norm.not.imatch."${n}",or(${any}))` : any;
  }).join(',');
}
/** Same rule on the client (tests, audits). */
export function inGroups(p: { norm: string; tags: string[]; gptPath: number[]; matchKey?: string | null }, groups: Group[]): boolean {
  const fits = (c: Clause) =>
    (!c.cats || c.cats.some((id) => p.gptPath.includes(id))) && (!c.tag || p.tags.includes(c.tag)) && (!c.need || c.need.some((id) => p.gptPath.includes(id)))
    && (!c.path || c.path === `{${p.gptPath.join(',')}}`) && (!c.has || new RegExp(c.has, 'i').test(p.norm)) && (!c.not || !new RegExp(c.not, 'i').test(p.norm)) && (!c.kg || /kgx/.test(p.matchKey ?? ''));
  return groups.some((g) => {
    const never = groupNever(g);
    return (!(never && new RegExp(never, 'i').test(p.norm)) && groupClauses(g).some(fits)) || withClause(g).some(fits);
  });
}

const PREFIX = '(ال|وال|بال|لل|و|ب)?';
const esc = (w: string) => w.trim().replace(/[.*+?^${}()|[\]\\"]/g, '');

/** Regex for "a word in the name starts with one of these" (or equals it, for words ending in `=`). */
export function wordsRegex(words: string[]): string {
  const starts = words.filter((w) => !w.endsWith('=')).map(esc);
  const exact = words.filter((w) => w.endsWith('=')).map((w) => esc(w.slice(0, -1)));
  const parts: string[] = [];
  if (starts.length) parts.push(`(${starts.join('|')})`);
  if (exact.length) parts.push(`(${exact.join('|')})([ ،,.)-]|$)`);
  return `(^|[ (])${PREFIX}(${parts.join('|')})`;
}
/** "The name contains one of these", used both to keep products out and to let them in. */
const notRegex = (words: string[]) => `(${words.map(esc).join('|')})`;

/** PostgREST `or` filter: a product is in any group whose words match and whose `not` words don't. */
export function groupsOr(groups: Group[]): string {
  return groups
    .map((g) => {
      const m = `search_norm.imatch."${wordsRegex(g.words)}"`;
      return g.not?.length ? `and(${m},search_norm.not.imatch."${notRegex(g.not)}")` : `and(${m})`;
    })
    .join(',');
}

/** Same rule on the client, for sample data. */
export function inGroup(normName: string, g: Group): boolean {
  const s = normName.toLowerCase();
  return new RegExp(wordsRegex(g.words)).test(s) && !(g.not?.length && new RegExp(notRegex(g.not)).test(s));
}

const norm = (s: string) =>
  s.toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\u064B-\u0652\u0640]/g, '').replace(/\s+/g, ' ').trim();

/** Every product is collected now: all categories are in scope. */
export function inScope(_name: string): boolean {
  return true;
}

/** For picked lists (home shelves, savings): the product fits at least one department, so it shows somewhere. */
export function strictlyInScope(name: string): boolean {
  const n = norm(name);
  return ACTIVE_DEPARTMENTS.some((d) => d.groups.some((g) => inGroup(n, g)));
}

/** Food and drink departments; the rest (cleaning, care, diapers) are "other" in hot deals. */
const FOOD = new Set(['fresh', 'meat', 'seafood', 'dairy', 'bakery', 'pantry', 'drinks', 'snacks', 'frozen']);
const NON_FOOD = ['cleaning', 'care'];
// Names that start with one of these are things, not food ("زجاجة مياه", "مسدس رش مياه", "صمغ ستيك").
const NON_FOOD_FIRST = new Set(['زجاجه', 'زجاجات', 'ابريق', 'مطاره', 'طبق', 'اطباق', 'فستان', 'سلك', 'مسدس', 'خزان', 'شوبك', 'كشاف', 'صانعه', 'لوحه', 'غطاء', 'كاميرا', 'ستره', 'بدله', 'مجموعه', 'صمغ', 'جالون', 'كول', 'سله', 'مكنسه', 'حافظه', 'علبه', 'علب', 'وعاء', 'اوعيه', 'قاعده', 'رف', 'مبرد', 'ثلاجه', 'سخان', 'غلايه', 'قارورة', 'قاروره', 'كيس', 'اكياس', 'مريله', 'منشفه', 'مناشف', 'لعبه', 'العاب', 'قلم', 'اقلام', 'دفتر', 'شنطه', 'حقيبه', 'ساعه', 'سماعه', 'شاحن', 'كفر', 'جراب', 'حذاء', 'قميص', 'بنطلون', 'تيشيرت', 'عبايه', 'دراعه', 'مخده', 'لحاف', 'سجاده', 'ستاره', 'مصباح', 'لمبه', 'فلتر', 'مرشح', 'فرن', 'شوايه', 'منقله', 'موقد', 'طاوله', 'كرسي', 'خاتم', 'سوار', 'قلاده', 'عقد', 'حلق', 'مظله', 'مكبر', 'دله', 'فطور', 'غداء', 'عشاء', 'بوفيه', 'قسيمه', 'اسفنج', 'اسفنجه', 'ليفه', 'مصفاه', 'ستاند', 'مهرسه', 'قوالب', 'سكراب', 'شموع', 'شمعه', 'مبشره', 'مقشره', 'مضرب']);
const TOOL = /(عصاره|عصارة|طقم|اداه|عجلات|ماكينه|جهاز|قالب|ملعقه|ملاعق|سكين|سكاكين|مقشره|مبشره|فراشي|فرشاه|حامل|منظم|علبه حفظ|كوب|اكواب|صحن|صحون|قدر|مقلاه|خلاط|كهربائي|بخاخ|موزع|لاصق|حقيبه|شنطه|كيس حفظ|ترمس|زجاجه ماء فارغه|مضخه|قطاعه|فتاحه|ميزان|دامبل|كيتلبيل|لشخصين|لشخص واحد|اطلاله|من اختيارك|اختيارك من|مطلي|حسب الطلب|بلوتوث|من مخمره|تمرين|ملابس|للسيارات|للسياره|سياره|tool|machine|holder|tupperware|borosil)/;
export function isFood(name: string): boolean {
  const n = norm(name);
  if (TOOL.test(n) || NON_FOOD_FIRST.has(n.split(' ')[0])) return false;
  const hit = (ids: (d: Department) => boolean) => ACTIVE_DEPARTMENTS.filter(ids).some((d) => d.groups.some((g) => inGroup(n, g)));
  const babyFood = ACTIVE_DEPARTMENTS.find((d) => d.id === 'baby')?.groups.find((g) => g.id === 'babyfood');
  if (hit((d) => NON_FOOD.includes(d.id)) || (hit((d) => d.id === 'baby') && !(babyFood && inGroup(n, babyFood)))) return false;
  return hit((d) => FOOD.has(d.id)) || !!(babyFood && inGroup(n, babyFood));
}
