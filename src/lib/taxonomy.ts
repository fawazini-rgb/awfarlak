/**
 * Browse tree: departments, then groups. A product belongs to a group when its
 * normalized name contains one of the group's words (and none of its `not` words).
 * Words are written already normalized (ا not أ, ه not ة, ي not ى) to match `search_norm`.
 */
export type Group = { id: string; name: string; words: string[]; not?: string[] };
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
      { id: 'milk', name: 'حليب', words: ['حليب', 'milk='], not: ['شوكولا', 'بسكويت', 'اطفال', 'رضع', 'كاكاو', 'chocolate', 'قهوه', 'لاتيه', 'كافيه', 'اسبريسو', 'موكا', 'نسكافيه', 'كيك', 'رقائق'] },
      { id: 'laban', name: 'لبن وزبادي', words: ['لبن=', 'روب=', 'زبادي', 'yoghurt', 'yogurt', 'laban'], not: ['لبنه'] },
      { id: 'cheese', name: 'أجبان ولبنة', words: ['جبن', 'جبنه', 'لبنه', 'cheese', 'حلوم', 'شيدر', 'موزاريلا'], not: ['شيبس', 'بسكويت', 'chips'] },
      { id: 'butter', name: 'زبدة وقشطة', words: ['زبده', 'قشطه', 'كريمه طبخ', 'كريمه خفق', 'butter', 'cream='], not: ['فول سوداني', 'peanut', 'ايس كريم', 'كريم شعر', 'كريم بشره', 'ice cream'] },
      { id: 'eggs', name: 'بيض', words: ['بيض=', 'eggs'], not: ['شوكولا', 'كيندر', 'بسكويت', 'شامبو', 'سخان'] },
      { id: 'desserts', name: 'حلويات مبردة', words: ['مهلبيه', 'كريم كراميل', 'بودنج', 'جيلو', 'pudding', 'custard'] },
    ],
  },
  {
    id: 'bakery', name: 'مخبوزات وفطور', icon: '🍞',
    groups: [
      { id: 'bread', name: 'خبز وصمون وتوست', words: ['خبز', 'صمون', 'توست', 'تورتيلا', 'كرواسون', 'رقاق', 'bread', 'buns'], not: ['فتات', 'محمصه'] },
      { id: 'cereal', name: 'حبوب الإفطار', words: ['كورن فليكس', 'شوفان', 'cereal', 'oats', 'كورنفليكس', 'جرانولا'] },
      { id: 'spreads', name: 'عسل ومربى وأدهان', words: ['عسل', 'مربي', 'نوتيلا', 'طحينه', 'زبده فول سوداني', 'honey', 'jam=', 'nutella'], not: ['شامبو', 'صابون', 'حبوب', 'تشيريوز', 'رقائق', 'حمص'] },
      { id: 'cake', name: 'كيك ومعجنات', words: ['كيك', 'كعك', 'مافن', 'دونات', 'cake='], not: ['خليط كيك'] },
    ],
  },
  {
    id: 'pantry', name: 'مواد غذائية أساسية', icon: '🍚',
    groups: [
      { id: 'rice', name: 'أرز', words: ['ارز', 'رز=', 'بسمتي', 'rice=', 'basmati'], not: ['حليب', 'طحين ارز', 'حلوي', 'زيت'] },
      { id: 'oil', name: 'زيوت وسمن', words: ['زيت', 'سمن', 'oil=', 'ghee'], not: ['زيت شعر', 'زيت محرك', 'زيت اطفال', 'تونه', 'سردين', 'sardine', 'tuna'] },
      { id: 'sugar', name: 'سكر وملح', words: ['سكر', 'ملح', 'sugar', 'salt='], not: ['خال من السكر', 'خالي من السكر', 'بدون سكر', 'بدون اضافه', 'sugar free', 'شيبس', 'chips', 'نكتار', 'عصير', 'مشروب', 'زيرو', 'رقائق', 'مغطاه'] },
      { id: 'flour', name: 'طحين وخلطات', words: ['طحين=', 'دقيق=', 'خميره', 'بيكنج', 'خليط كيك', 'flour'], not: ['معكرونه'] },
      { id: 'pasta', name: 'معكرونة ونودلز', words: ['معكرونه', 'مكرونه', 'باستا', 'سباغيتي', 'اسباجيتي', 'شعيريه', 'اندومي', 'نودلز', 'pasta', 'noodle', 'spaghetti'] },
      { id: 'legumes', name: 'بقوليات', words: ['عدس', 'حمص', 'فول=', 'فاصوليا', 'لوبيا', 'برغل', 'lentil', 'chickpea'], not: ['فول سوداني', 'peanut'] },
      { id: 'canned', name: 'معلبات', words: ['ذره حلوه', 'فول مدمس', 'معلب', 'فطر', 'زيتون', 'مخلل', 'canned', 'olives', 'pickles'], not: ['تونه', 'سردين', 'زيت زيتون'] },
      { id: 'sauces', name: 'صلصات ومعجون', words: ['صلصه', 'معجون طماطم', 'كاتشب', 'مايونيز', 'خردل', 'مرق', 'ketchup', 'mayonnaise', 'sauce'], not: ['معجون اسنان'] },
      { id: 'spices', name: 'بهارات', words: ['بهارات', 'بهار', 'كمون', 'كركم', 'فلفل اسود', 'هيل=', 'زعفران', 'قرفه', 'لومي', 'spice', 'cumin', 'saffron', 'cardamom'], not: ['شاي', 'قهوه', 'مشروب'] },
    ],
  },
  {
    id: 'drinks', name: 'مشروبات', icon: '🥤',
    groups: [
      { id: 'water', name: 'مياه', words: ['مياه', 'ماء=', 'water='], not: ['ماء ورد', 'مزيل عرق', 'micellar', 'تواليت', 'عطر', 'edt'] },
      { id: 'juice', name: 'عصائر', words: ['عصير', 'نكتار', 'juice', 'nectar', 'شراب'] },
      { id: 'soda', name: 'مشروبات غازية', words: ['بيبسي', 'كولا', 'سفن اب', 'ميرندا', 'سبرايت', 'فانتا', 'ماونتن', 'غازي', 'pepsi', 'cola', '7up', 'sprite', 'fanta'] },
      { id: 'hot', name: 'شاي وقهوة', words: ['شاي', 'قهوه', 'نسكافيه', 'كابتشينو', 'هيل=', 'tea=', 'coffee', 'nescafe'], not: ['ملعقه شاي', 'كوب='] },
      { id: 'energy', name: 'مشروبات طاقة', words: ['مشروب الطاقه', 'مشروب طاقه', 'ريد بول', 'red bull', 'energy drink', 'كودرد', 'مونستر'] },
    ],
  },
  {
    id: 'snacks', name: 'سناكات وحلويات', icon: '🍫',
    groups: [
      { id: 'chips', name: 'شيبس', words: ['شيبس', 'chips', 'برينجلز', 'pringles', 'دوريتوس', 'ليز=', 'بفك', 'فشار', 'popcorn'] },
      { id: 'choc', name: 'شوكولاتة', words: ['شوكولا', 'chocolate', 'كيت كات', 'سنيكرز', 'جالكسي', 'مارس=', 'كيندر', 'kitkat', 'snickers'], not: ['قهوه', 'نسكافيه', 'رقائق', 'مشروب', 'حليب كاكاو', 'موكا', 'حبوب'] },
      { id: 'biscuit', name: 'بسكويت وويفر', words: ['بسكويت', 'biscuit', 'كوكيز', 'cookies', 'ويفر', 'wafer', 'اوريو', 'oreo'] },
      { id: 'nuts', name: 'مكسرات وتمور', words: ['مكسرات', 'فستق', 'كاجو', 'لوز', 'فول سوداني', 'بندق', 'تمر', 'nuts', 'dates', 'almond', 'cashew', 'pistachio'], not: ['حليب لوز', 'شوكولا', 'نوتيلا', 'كريمه', 'حلاوه', 'حبوب', 'موسيلي'] },
      { id: 'sweets', name: 'حلويات وعلك', words: ['حلاوه', 'حلوي', 'علك', 'مصاص', 'جيلي', 'candy', 'gum=', 'جيلاتين'], not: ['مشروب'] },
    ],
  },
  {
    id: 'frozen', name: 'مجمدات', icon: '❄️',
    groups: [
      { id: 'fchicken', name: 'دجاج مجمد', words: ['دجاج مجمد', 'دجاج كامل مجمد', 'صدور دجاج مجمد', 'frozen chicken', 'ناجتس', 'nuggets', 'تندرز', 'برجر دجاج'] },
      { id: 'fmeat', name: 'لحوم مجمدة', words: ['لحم مجمد', 'مفروم مجمد', 'برجر لحم', 'كباب مجمد', 'frozen beef', 'frozen meat'] },
      { id: 'fseafood', name: 'أسماك وروبيان مجمد', words: ['سمك مجمد', 'روبيان مجمد', 'فيليه سمك', 'اصابع سمك', 'frozen fish', 'frozen shrimp', 'fish fingers'] },
      { id: 'icecream', name: 'آيس كريم', words: ['ايس كريم', 'ايسكريم', 'ice cream', 'مثلجات'] },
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
      { id: 'bags', name: 'أكياس وقصدير', words: ['اكياس قمامه', 'اكياس نفايات', 'اكياس فريزر', 'اكياس ثلاجه', 'كيس قمامه', 'قصدير', 'نايلون', 'garbage bag', 'foil', 'cling'], not: ['شاي'] },
    ],
  },
  {
    id: 'care', name: 'عناية شخصية', icon: '🧴',
    groups: [
      { id: 'hair', name: 'شعر', words: ['شامبو', 'بلسم=', 'زيت شعر', 'كريم شعر', 'shampoo', 'conditioner', 'hair='] },
      { id: 'body', name: 'صابون واستحمام', words: ['صابون', 'شاور', 'غسول', 'soap', 'shower', 'body wash', 'لوشن', 'lotion'], not: ['صحون', 'اطباق', 'فم', 'ملابس'] },
      { id: 'oral', name: 'أسنان', words: ['معجون اسنان', 'فرشاه اسنان', 'غسول فم', 'toothpaste', 'toothbrush', 'mouthwash', 'سنسوداين', 'كولجيت', 'colgate', 'sensodyne'] },
      { id: 'deo', name: 'مزيل عرق وعطور', words: ['مزيل عرق', 'عطر=', 'deodorant', 'perfume', 'body spray'], not: ['شامبو', 'منظف'] },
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
    id: 'electronics', name: 'إلكترونيات وأجهزة', icon: '📺',
    groups: [
      { id: 'phones', name: 'جوالات وتابلت', words: ['ايفون', 'iphone', 'سامسونج جالكسي', 'galaxy', 'جوال', 'هاتف', 'phone', 'ايباد', 'ipad', 'تابلت', 'tablet', 'شاومي', 'هواوي'], not: ['كفر', 'شاحن', 'cover', 'case', 'كاميرا', 'قاعده', 'حامل'] },
      { id: 'tv', name: 'تلفزيونات وصوت', words: ['تلفزيون', 'شاشه', 'tv=', 'television', 'ساوند بار', 'soundbar', 'مسرح منزلي'], not: ['غلايه'] },
      { id: 'computers', name: 'كمبيوتر وألعاب', words: ['لابتوب', 'laptop', 'كمبيوتر', 'computer', 'بلايستيشن', 'playstation', 'ps5', 'xbox', 'نينتندو', 'طابعه', 'printer', 'شاشه كمبيوتر', 'monitor'] },
      { id: 'kitchenapp', name: 'أجهزة مطبخ', words: ['خلاط', 'قلايه', 'غلايه', 'ميكروويف', 'محمصه خبز', 'توستر', 'عجان', 'ماكينه قهوه', 'blender', 'fryer', 'kettle', 'microwave', 'toaster', 'mixer'], not: ['علب', 'صحن', 'اكياس'] },
      { id: 'homeapp', name: 'أجهزة منزلية', words: ['مكنسه', 'غساله', 'ثلاجه', 'فريزر', 'مكيف', 'دفايه', 'مروحه', 'مكوي', 'vacuum', 'washer', 'fridge', 'heater', 'fan=', 'iron='], not: ['اكياس', 'كبسولات'] },
      { id: 'acc', name: 'سماعات وإكسسوارات', words: ['سماعه', 'سماعات', 'شاحن', 'كيبل', 'باور بانك', 'ساعه ذكيه', 'headphone', 'earbuds', 'charger', 'cable', 'power bank', 'smart watch', 'airpods'] },
    ],
  },
  {
    id: 'home', name: 'منزل ومطبخ', icon: '🍳',
    groups: [
      { id: 'cookware', name: 'أواني الطبخ', words: ['قدر=', 'طاوه', 'مقلاه', 'طقم طبخ', 'cookware', 'pan=', 'pot='] },
      { id: 'tableware', name: 'صحون وأكواب', words: ['صحن', 'اكواب', 'كوب=', 'فناجين', 'ملاعق', 'طقم صحون', 'plate', 'mug', 'cup=', 'cutlery'], not: ['نودلز', 'شعيريه', 'اندومي'] },
      { id: 'storage', name: 'تخزين وتنظيم', words: ['علب=', 'حافظه', 'منظم', 'سله=', 'container', 'organizer', 'storage'], not: ['فاصوليا', 'مقرمشات', 'بهارات', 'صلصه'] },
      { id: 'furniture', name: 'أثاث وديكور', words: ['طاوله', 'كرسي', 'كنب', 'رف=', 'سجاد', 'ستاره', 'مخده', 'لحاف', 'table', 'chair', 'sofa', 'shelf', 'rug=', 'pillow'] },
      { id: 'tools', name: 'أدوات وعدد', words: ['مفك', 'دريل', 'عده=', 'لمبه', 'بطاريه', 'tool=', 'drill', 'bulb', 'battery'] },
    ],
  },
  {
    id: 'pets', name: 'حيوانات أليفة', icon: '🐱',
    groups: [
      { id: 'cats', name: 'قطط', words: ['قطط', 'قطه', 'cat=', 'cat food', 'whiskas', 'ويسكاس', 'رمل قطط'] },
      { id: 'dogs', name: 'كلاب وطيور', words: ['كلاب', 'كلب=', 'dog=', 'طيور', 'bird='] },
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

/** Shown now: food, drinks, cleaning and personal care. The rest come in later phases. */
const LATER = new Set(['electronics', 'home', 'pets']);
export const ACTIVE_DEPARTMENTS = DEPARTMENTS.filter((d) => !LATER.has(d.id));

export const findDepartment = (id: string) => ACTIVE_DEPARTMENTS.find((d) => d.id === id);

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

/** False for products of the later phases (electronics, home, pets) that fit no current department. */
export function inScope(name: string): boolean {
  const n = norm(name);
  const later = DEPARTMENTS.filter((d) => LATER.has(d.id)).some((d) => d.groups.some((g) => inGroup(n, g)));
  if (!later) return true;
  return ACTIVE_DEPARTMENTS.some((d) => d.groups.some((g) => inGroup(n, g)));
}

const DEVICE = /(ماكينه|جهاز|واط|اداه|كهربائي|شاحن|الشحن|خلاط|مكواه|سخان|قلايه|غلايه)/;
/** Stricter than inScope, for picked lists like hot deals: must fit a current department, no later one, and not be a device. */
export function strictlyInScope(name: string): boolean {
  const n = norm(name);
  if (DEVICE.test(n)) return false;
  if (DEPARTMENTS.filter((d) => LATER.has(d.id)).some((d) => d.groups.some((g) => inGroup(n, g)))) return false;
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
