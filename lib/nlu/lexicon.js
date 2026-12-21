// Vocabulary for the offline rule parser: Roman Urdu, Urdu script, Hindi (Devanagari),
// plus common Punjabi forms. The LLM parser is used for the other regional languages.

export const UNIT_WORDS = {
  kg: ['kilo', 'kilu', 'kg', 'kgs', 'kilogram', 'kilay', 'کلو', 'किलो', 'किलोग्राम'],
  g: ['gram', 'grams', 'gm', 'گرام', 'ग्राम'],
  l: ['litre', 'liter', 'ltr', 'litar', 'leter', 'لیٹر', 'लीटर'],
  ml: ['ml'],
  pcs: ['piece', 'pieces', 'pc', 'pcs', 'adad', 'dana', 'daane', 'عدد', 'دانے', 'नग', 'पीस'],
  dozen: ['darjan', 'dozen', 'درجن', 'दर्जन'],
  packet: ['packet', 'packets', 'paket', 'pack', 'pckt', 'پیکٹ', 'पैकेट'],
  bag: ['bori', 'boriyan', 'bag', 'bags', 'بوری', 'बोरी'],
  box: ['dabba', 'dabbay', 'dibba', 'box', 'carton', 'peti', 'ڈبہ', 'ڈبے', 'पेटी', 'डिब्बा'],
  bottle: ['bottle', 'bottles', 'botal', 'botlen', 'بوتل', 'बोतल'],
};
// "pao" is a quarter kilo; "sair" (seer) is close to one kilo in shop talk.
export const SPECIAL_QTY = { pao: { qty: 0.25, unit: 'kg' }, 'پاؤ': { qty: 0.25, unit: 'kg' }, 'पाव': { qty: 0.25, unit: 'kg' } };

export const MONEY_WORDS = ['rupay', 'rupaye', 'rupee', 'rupees', 'rupaiya', 'rupia', 'rs', 'pkr', 'روپے', 'روپیہ', 'روپئے', 'रुपये', 'रुपए', 'रुपया', 'रु'];
export const RATE_WORDS = ['hisaab', 'hisab', 'fi', 'per', 'rate', 'bhao', 'bhaav', 'bhav', 'qeemat', 'حساب', 'فی', 'ریٹ', 'بھاؤ', 'हिसाब', 'प्रति', 'भाव', 'रेट'];
export const TOTAL_WORDS = ['total', 'kul', 'sab', 'mila', 'کل', 'टोटल', 'कुल'];

// canonical name -> { unit, aliases, ur, hi }
export const PRODUCTS = {
  cheeni: { unit: 'kg', ur: 'چینی', hi: 'चीनी', aliases: ['cheeni', 'chini', 'cheni', 'sugar', 'shakkar', 'shakar', 'چینی', 'شکر', 'चीनी', 'शक्कर'] },
  aata: { unit: 'kg', ur: 'آٹا', hi: 'आटा', aliases: ['aata', 'atta', 'ata', 'aatta', 'flour', 'آٹا', 'آٹے', 'आटा'] },
  chawal: { unit: 'kg', ur: 'چاول', hi: 'चावल', aliases: ['chawal', 'chawel', 'chaawal', 'chaval', 'rice', 'چاول', 'चावल'] },
  daal: { unit: 'kg', ur: 'دال', hi: 'दाल', aliases: ['daal', 'dal', 'daal chana', 'دال', 'दाल'] },
  ghee: { unit: 'kg', ur: 'گھی', hi: 'घी', aliases: ['ghee', 'ghi', 'گھی', 'घी'] },
  tel: { unit: 'l', ur: 'تیل', hi: 'तेल', aliases: ['tel', 'oil', 'cooking oil', 'تیل', 'तेल'] },
  doodh: { unit: 'l', ur: 'دودھ', hi: 'दूध', aliases: ['doodh', 'dudh', 'milk', 'دودھ', 'दूध'] },
  'chai patti': { unit: 'kg', ur: 'چائے پتی', hi: 'चाय पत्ती', aliases: ['chai patti', 'chaipatti', 'patti', 'tea', 'chai', 'چائے پتی', 'پتی', 'چائے', 'चाय पत्ती', 'पत्ती', 'चाय'] },
  namak: { unit: 'kg', ur: 'نمک', hi: 'नमक', aliases: ['namak', 'salt', 'نمک', 'नमक'] },
  anday: { unit: 'dozen', ur: 'انڈے', hi: 'अंडे', aliases: ['anday', 'anday', 'ande', 'anda', 'eggs', 'egg', 'انڈے', 'انڈا', 'अंडे', 'अंडा'] },
  sabun: { unit: 'pcs', ur: 'صابن', hi: 'साबुन', aliases: ['sabun', 'saban', 'soap', 'صابن', 'साबुन'] },
  besan: { unit: 'kg', ur: 'بیسن', hi: 'बेसन', aliases: ['besan', 'بیسن', 'बेसन'] },
  maida: { unit: 'kg', ur: 'میدہ', hi: 'मैदा', aliases: ['maida', 'maidah', 'میدہ', 'मैदा'] },
  mirch: { unit: 'kg', ur: 'مرچ', hi: 'मिर्च', aliases: ['mirch', 'mirchi', 'lal mirch', 'مرچ', 'मिर्च'] },
  haldi: { unit: 'kg', ur: 'ہلدی', hi: 'हल्दी', aliases: ['haldi', 'turmeric', 'ہلدی', 'हल्दी'] },
  biscuit: { unit: 'packet', ur: 'بسکٹ', hi: 'बिस्कुट', aliases: ['biscuit', 'biscuits', 'biskut', 'بسکٹ', 'बिस्कुट'] },
  'cold drink': { unit: 'bottle', ur: 'کولڈ ڈرنک', hi: 'कोल्ड ड्रिंक', aliases: ['cold drink', 'drink', 'کولڈ ڈرنک', 'कोल्ड ड्रिंक'] },
  dahi: { unit: 'kg', ur: 'دہی', hi: 'दही', aliases: ['dahi', 'yogurt', 'دہی', 'दही'] },
};

export const INTENT_WORDS = {
  sale: ['bechi', 'becha', 'beche', 'bechay', 'bech', 'bechin', 'bechain', 'farokht', 'sale', 'sold', 'bikri', 'biki', 'bika', 'vechi', 'vecheya', 'vechya', 'vechiyan', 'بیچی', 'بیچا', 'بیچے', 'بیچ', 'فروخت', 'बेची', 'बेचा', 'बेचे', 'बेच', 'बिक्री', 'बिकी'],
  purchase: ['khareeda', 'khareedi', 'khareede', 'kharida', 'kharidi', 'kharide', 'khareed', 'kharid', 'purchase', 'bought', 'mangwaya', 'mangwai', 'mangwaye', 'aaya', 'aya', 'khareedeya', 'aayi', 'aayin', 'خریدا', 'خریدی', 'خریدے', 'خرید', 'منگوایا', 'منگوائی', 'खरीदा', 'खरीदी', 'खरीदे', 'मंगवाया'],
  give: ['di', 'diya', 'diye', 'de', 'de di', 'de diya', 'dittay', 'ditti', 'دی', 'دیا', 'دیے', 'दी', 'दिया', 'दिए'],
  take: ['li', 'liya', 'liye', 'le', 'le li', 'lia', 'لی', 'لیا', 'لیے', 'ली', 'लिया', 'लिए'],
  credit: ['udhaar', 'udhar', 'udhaar par', 'qarz', 'ادھار', 'قرض', 'उधार'],
  expense: ['kharcha', 'kharch', 'kharchay', 'kharche', 'bill', 'kiraya', 'kiraaya', 'rent', 'tankhwah', 'tankha', 'salary', 'bijli', 'gas', 'petrol', 'mazdoori', 'mazdori', 'khana', 'transport', 'kiraya', 'خرچ', 'خرچہ', 'خرچے', 'بل', 'کرایہ', 'تنخواہ', 'بجلی', 'گیس', 'پیٹرول', 'مزدوری', 'खर्च', 'खर्चा', 'बिल', 'किराया', 'तनख्वाह', 'बिजली', 'गैस', 'पेट्रोल', 'मजदूरी'],
  paid: ['diye', 'diya', 'diyay', 'de', 'dey', 'diay', 'ada', 'jama', 'bheje', 'bheja', 'lotaye', 'lautaye', 'wapas', 'chukaye', 'dittay', 'ditte', 'دیے', 'دیئے', 'دیا', 'ادا', 'جمع', 'بھیجے', 'لوٹائے', 'واپس', 'दिए', 'दिये', 'दिया', 'जमा', 'भेजे', 'लौटाए', 'वापस', 'चुकाए'],
  stockIn: ['stock', 'add', 'shamil', 'daal', 'dal do', 'jama', 'rakh', 'aya', 'aaya', 'اسٹاک', 'شامل', 'स्टॉक', 'जोड़'],
  newProduct: ['naya', 'nayi', 'nai', 'new', 'نیا', 'نئی', 'नया', 'नई'],
  question: ['kitna', 'kitni', 'kitne', 'kitnay', 'kya', 'kaun', 'kon', 'kis', 'kisi', 'batao', 'bataen', 'bataein', 'bata', 'dikhao', 'kinna', 'kinni', 'kinne', 'کتنا', 'کتنی', 'کتنے', 'کیا', 'کون', 'کس', 'بتاؤ', 'بتائیں', 'بتا', 'دکھاؤ', 'कितना', 'कितनी', 'कितने', 'क्या', 'कौन', 'किस', 'बताओ', 'बताइए', 'बता', 'दिखाओ'],
  dues: ['udhaar', 'udhar', 'baqaya', 'bakaya', 'baqi', 'lene', 'lena', 'ادھار', 'بقایا', 'باقی', 'لینے', 'उधार', 'बकाया', 'बाकी', 'लेने'],
  payable: ['dene', 'dena', 'dainay', 'payable', 'supplier', 'دینے', 'देने', 'देना'],
  stockQ: ['stock', 'maal', 'bachi', 'bacha', 'bache', 'baqi', 'pada', 'padi', 'hai', 'اسٹاک', 'مال', 'بچی', 'بچا', 'باقی', 'स्टॉक', 'माल', 'बची', 'बचा', 'बाकी'],
  cash: ['cash', 'galla', 'gallay', 'galle', 'naqad', 'naqdi', 'paise', 'paisay', 'کیش', 'گلہ', 'گلے', 'نقد', 'پیسے', 'नकद', 'गल्ला', 'पैसे'],
  report: ['sale', 'sales', 'bikri', 'kamai', 'munafa', 'profit', 'faida', 'nafa', 'report', 'hisaab', 'hisab', 'karobar', 'فروخت', 'منافع', 'کمائی', 'فائدہ', 'رپورٹ', 'حساب', 'کاروبار', 'बिक्री', 'कमाई', 'मुनाफा', 'फायदा', 'रिपोर्ट', 'हिसाब'],
  undo: ['undo', 'cancel', 'galat', 'ghalat', 'mita', 'mitao', 'hatao', 'delete', 'غلط', 'مٹا', 'منسوخ', 'ہٹاؤ', 'गलत', 'रद्द', 'हटाओ', 'मिटाओ'],
  help: ['salam', 'salaam', 'assalam', 'assalamualaikum', 'aoa', 'hello', 'hi', 'help', 'madad', 'السلام', 'سلام', 'مدد', 'नमस्ते', 'मदद', 'हेलो'],
  setPrice: ['rate', 'qeemat', 'price', 'bhao', 'bhaav', 'ریٹ', 'قیمت', 'भाव', 'कीमत', 'रेट'],
  setVerb: ['kar do', 'kardo', 'karo', 'rakh do', 'rakho', 'rakhdo', 'کر دو', 'رکھو', 'कर दो', 'रखो'],
};

export const PERIOD_WORDS = {
  today: ['aaj', 'aj', 'today', 'آج', 'आज'],
  yesterday: ['kal', 'yesterday', 'کل', 'कल'],
  week: ['hafta', 'hafte', 'haftay', 'week', 'ہفتہ', 'ہفتے', 'हफ्ता', 'हफ्ते', 'सप्ताह'],
  month: ['mahina', 'mahinay', 'mahine', 'month', 'مہینہ', 'مہینے', 'महीना', 'महीने'],
};

export const EXPENSE_CATEGORY = {
  bijli: 'electricity', 'بجلی': 'electricity', 'बिजली': 'electricity',
  gas: 'gas', 'گیس': 'gas', 'गैस': 'gas',
  kiraya: 'rent', kiraaya: 'rent', rent: 'rent', 'کرایہ': 'rent', 'किराया': 'rent',
  tankhwah: 'salary', tankha: 'salary', salary: 'salary', 'تنخواہ': 'salary', 'तनख्वाह': 'salary',
  petrol: 'fuel', 'پیٹرول': 'fuel', 'पेट्रोल': 'fuel',
  mazdoori: 'labour', mazdori: 'labour', 'مزدوری': 'labour', 'मजदूरी': 'labour',
  khana: 'food', transport: 'transport',
};

export const SUPPLIER_HINTS = ['supplier', 'dealer', 'traders', 'trader', 'wholesaler', 'agency', 'company', 'store', 'sons', 'سپلائر', 'ڈیلر', 'ٹریڈرز', 'सप्लायर', 'डीलर'];

export const PARTY_MARKERS = {
  to: ['ko', 'kou', 'نوں', 'nu', 'noo', 'کو', 'को'],
  by: ['ne', 'nay', 'نے', 'ने'],
  from: ['se', 'say', 'توں', 'ton', 'سے', 'से'],
  of: ['ka', 'ki', 'ke', 'da', 'di', 'کا', 'کی', 'کے', 'का', 'की', 'के'],
};

export const YES_WORDS = ['haan', 'han', 'haa', 'ha', 'ji', 'jee', 'g', 'yes', 'ok', 'okay', 'theek', 'thik', 'sahi', 'kar do', 'likh do', 'bilkul', 'ہاں', 'جی', 'ٹھیک', 'صحیح', 'हाँ', 'हां', 'जी', 'ठीक', 'सही'];
export const NO_WORDS = ['nahi', 'nahin', 'na', 'no', 'mat', 'cancel', 'rehne do', 'chhodo', 'nai', 'نہیں', 'نا', 'مت', 'رہنے دو', 'नहीं', 'ना', 'मत', 'रहने दो'];

// Words that are never a product or a person's name.
export const STOPWORDS = new Set([
  'aaj', 'aj', 'kal', 'maine', 'mene', 'main', 'mein', 'mai', 'ne', 'nay', 'ko', 'se', 'ka', 'ki', 'ke', 'hai', 'hain', 'he', 'tha', 'thi', 'the', 'thay',
  'kar', 'kiya', 'kiye', 'ki', 'kia', 'karo', 'do', 'diya', 'diye', 'di', 'de', 'li', 'liya', 'liye', 'gaya', 'gayi', 'gaye', 'raha', 'rahi', 'aur', 'or', 'bhi', 'to', 'tu',
  'wala', 'wali', 'walay', 'sirf', 'total', 'kul', 'abhi', 'please', 'plz', 'bhai', 'yaar', 'ji', 'jee', 'haan', 'nahi', 'ek', 'koi', 'sab', 'apna', 'apne', 'mera', 'meri', 'mere',
  'hisaab', 'hisab', 'rate', 'fi', 'per', 'hamara', 'hamari', 'is', 'us', 'ye', 'yeh', 'wo', 'woh', 'ab', 'phir', 'jo', 'kitna', 'kitni', 'kitne', 'kya', 'batao', 'bata',
  'aaya', 'aya', 'naya', 'nayi', 'nai', 'new', 'add', 'stock', 'mein', 'par', 'pe', 'udhaar', 'udhar', 'cash', 'naqad', 'paise', 'paisay', 'wapas', 'jama', 'ada',
  'customer', 'supplier', 'product', 'cheez', 'cheezein', 'item', 'items', 'gahak', 'grahak', 'dukan', 'dukaan', 'shop', 'and', 'the', 'for', 'of', 'da', 'nu', 'ton', 'si', 'sigi', 'aye', 'hoye', 'hoya', 'hua', 'hui', 'hue',
  'بھی', 'اور', 'نے', 'کو', 'سے', 'کا', 'کی', 'کے', 'ہے', 'ہیں', 'تھا', 'تھی', 'تھے', 'آج', 'کل', 'میں', 'نے', 'کیا', 'دیا', 'دیے', 'لیا', 'لی', 'دی', 'حساب', 'فی', 'روپے', 'ادھار', 'اسٹاک', 'پر', 'سب', 'کتنا', 'کتنی', 'کتنے', 'بتاؤ',
  'भी', 'और', 'ने', 'को', 'से', 'का', 'की', 'के', 'है', 'हैं', 'था', 'थी', 'थे', 'आज', 'कल', 'मैंने', 'में', 'किया', 'दिया', 'दिए', 'लिया', 'ली', 'दी', 'हिसाब', 'रुपये', 'उधार', 'स्टॉक', 'पर', 'सब', 'कितना', 'कितनी', 'कितने', 'बताओ',
]);
