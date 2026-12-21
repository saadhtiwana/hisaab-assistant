// Reply wording in Roman Urdu, Urdu script and Hindi. Replies are short, say the numbers
// back, and end with the new stock or balance, so a user who cannot read can check the
// voice reply. Other languages are translated from the Roman Urdu text when an AI key is set.
import { PRODUCTS } from '../nlu/lexicon.js';

const fmt = n => Number(n).toLocaleString('en-PK', { maximumFractionDigits: 2 });
const qtyFmt = n => Number(n).toLocaleString('en-PK', { maximumFractionDigits: 3 });

const UNIT_NAMES = {
  roman: { kg: 'kilo', g: 'gram', l: 'litre', ml: 'ml', pcs: 'adad', dozen: 'darjan', packet: 'packet', bag: 'bori', box: 'dabba', bottle: 'bottle' },
  urdu: { kg: 'کلو', g: 'گرام', l: 'لیٹر', ml: 'ملی لیٹر', pcs: 'عدد', dozen: 'درجن', packet: 'پیکٹ', bag: 'بوری', box: 'ڈبہ', bottle: 'بوتل' },
  hindi: { kg: 'किलो', g: 'ग्राम', l: 'लीटर', ml: 'मिलीलीटर', pcs: 'नग', dozen: 'दर्जन', packet: 'पैकेट', bag: 'बोरी', box: 'डिब्बा', bottle: 'बोतल' },
};
const CATEGORY = {
  roman: { electricity: 'bijli', gas: 'gas', rent: 'kiraya', salary: 'tankhwah', fuel: 'petrol', labour: 'mazdoori', food: 'khana', transport: 'transport', other: 'mutafarriq' },
  urdu: { electricity: 'بجلی', gas: 'گیس', rent: 'کرایہ', salary: 'تنخواہ', fuel: 'پیٹرول', labour: 'مزدوری', food: 'کھانا', transport: 'ٹرانسپورٹ', other: 'متفرق' },
  hindi: { electricity: 'बिजली', gas: 'गैस', rent: 'किराया', salary: 'तनख्वाह', fuel: 'पेट्रोल', labour: 'मजदूरी', food: 'खाना', transport: 'ट्रांसपोर्ट', other: 'अन्य' },
};
const PERIOD = {
  roman: { today: 'Aaj', yesterday: 'Kal', week: 'Is hafte', month: 'Is mahine' },
  urdu: { today: 'آج', yesterday: 'کل', week: 'اس ہفتے', month: 'اس مہینے' },
  hindi: { today: 'आज', yesterday: 'कल', week: 'इस हफ्ते', month: 'इस महीने' },
};

export const langOf = l => (l === 'urdu' || l === 'hindi' ? l : 'roman');
const L = lang => langOf(lang);
const cap = s => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

export function productName(name, lang) {
  const p = PRODUCTS[name?.toLowerCase?.()];
  if (L(lang) === 'urdu' && p) return p.ur;
  if (L(lang) === 'hindi' && p) return p.hi;
  return cap(name);
}
export const unitName = (u, lang) => UNIT_NAMES[L(lang)][u] || u || '';
const money = (n, lang) => (L(lang) === 'urdu' ? `${fmt(n)} روپے` : L(lang) === 'hindi' ? `${fmt(n)} रुपये` : `Rs ${fmt(n)}`);
const qu = (q, u, lang) => `${qtyFmt(q)} ${unitName(u, lang)}`;

/** One-line description of a command, used in confirmation questions. */
export function summary(cmd, lang) {
  const l = L(lang);
  const p = productName(cmd.product, l);
  const q = cmd.quantity !== null ? qu(cmd.quantity, cmd.unit, l) : '';
  const price = cmd.unitPrice !== null ? (l === 'urdu' ? `${money(cmd.unitPrice, l)} فی ${unitName(cmd.unit, l)}` : l === 'hindi' ? `${money(cmd.unitPrice, l)} प्रति ${unitName(cmd.unit, l)}` : `${money(cmd.unitPrice, l)} fi ${unitName(cmd.unit, l)}`)
    : cmd.total !== null ? (l === 'urdu' ? `کل ${money(cmd.total, l)}` : l === 'hindi' ? `कुल ${money(cmd.total, l)}` : `kul ${money(cmd.total, l)}`) : '';
  const credit = cmd.paymentMode === 'credit' ? (l === 'urdu' ? ` (${cmd.party || ''} کا ادھار)` : l === 'hindi' ? ` (${cmd.party || ''} का उधार)` : ` (${cmd.party || ''} ka udhaar)`) : '';
  const verbs = {
    roman: { sale: 'Sale', purchase: 'Khareedari', expense: 'Kharcha', payment_in: 'Wusooli', payment_out: 'Adaigi', stock_in: 'Stock mein izafa', add_product: 'Naya product', set_price: 'Naya rate' },
    urdu: { sale: 'فروخت', purchase: 'خریداری', expense: 'خرچہ', payment_in: 'وصولی', payment_out: 'ادائیگی', stock_in: 'اسٹاک میں اضافہ', add_product: 'نئی چیز', set_price: 'نیا ریٹ' },
    hindi: { sale: 'बिक्री', purchase: 'खरीद', expense: 'खर्च', payment_in: 'वसूली', payment_out: 'भुगतान', stock_in: 'स्टॉक में बढ़त', add_product: 'नया सामान', set_price: 'नया भाव' },
  }[l];
  const v = verbs[cmd.intent] || cmd.intent;
  if (['payment_in', 'payment_out', 'expense'].includes(cmd.intent)) return `${v}: ${cmd.party ? cmd.party + ', ' : ''}${money(cmd.amount ?? 0, l)}`;
  return `${v}: ${[q, p, price].filter(Boolean).join(' ')}${credit}`.trim();
}

const T = {
  roman: {
    sale: v => `✅ Sale likh di: ${qu(v.qty, v.unit, 'roman')} ${productName(v.product, 'roman')} × ${money(v.rate, 'roman')} = ${money(v.amount, 'roman')}${v.credit ? ` (${v.party} ke naam udhaar)` : ''}. ${productName(v.product, 'roman')} ka stock ab ${qu(v.stock, v.unit, 'roman')} hai.${v.low ? ' ⚠️ Stock kam reh gaya hai.' : ''}${v.fromList ? ' (Rate list se liya.)' : ''}`,
    purchase: v => `✅ Khareedari likh di: ${qu(v.qty, v.unit, 'roman')} ${productName(v.product, 'roman')} × ${money(v.rate, 'roman')} = ${money(v.amount, 'roman')}${v.credit ? ` (${v.party} ko dene hain)` : ''}. Stock ab ${qu(v.stock, v.unit, 'roman')}.`,
    stock_in: v => `✅ ${productName(v.product, 'roman')} ka stock ${qu(v.qty, v.unit, 'roman')} barha diya. Ab ${qu(v.stock, v.unit, 'roman')} hai.`,
    expense: v => `✅ Kharcha likh diya: ${money(v.amount, 'roman')} (${CATEGORY.roman[v.category] || v.category}).`,
    payment_in: v => `✅ ${v.party} se ${money(v.amount, 'roman')} wusool hue. ${v.balance > 0 ? `Ab ${v.party} ka baqaya ${money(v.balance, 'roman')} hai.` : v.balance < 0 ? `${v.party} ka ${money(-v.balance, 'roman')} advance aap ke paas hai.` : `${v.party} ka hisaab saaf ho gaya.`}`,
    payment_out: v => `✅ ${v.party} ko ${money(v.amount, 'roman')} ada kiye. ${v.balance > 0 ? `Ab unhein ${money(v.balance, 'roman')} dene baqi hain.` : v.balance < 0 ? `Ye ${money(-v.balance, 'roman')} advance likha gaya.` : 'Un ka hisaab saaf ho gaya.'}`,
    add_product: v => `✅ ${productName(v.product, 'roman')} add ho gaya${v.price !== null ? `, rate ${money(v.price, 'roman')} fi ${unitName(v.unit, 'roman')}` : ''}.`,
    set_price: v => `✅ ${productName(v.product, 'roman')} ka rate ab ${money(v.price, 'roman')} fi ${unitName(v.unit, 'roman')} hai.`,
    stock_one: v => `${productName(v.product, 'roman')}: ${qu(v.stock, v.unit, 'roman')} baqi hai.${v.low ? ' ⚠️ Stock kam hai, maal mangwa lein.' : ''}`,
    stock_none: v => `${productName(v.product, 'roman')} ka koi record nahi mila.`,
    stock_all: v => (v.items.length ? `Stock: ${v.items.map(i => `${productName(i.name, 'roman')} ${qu(i.stock_qty, i.unit, 'roman')}`).join(', ')}.${v.low.length ? ` ⚠️ Kam stock: ${v.low.map(i => productName(i.name, 'roman')).join(', ')}.` : ''}` : 'Abhi koi stock record nahi hai.'),
    report: v => `📊 ${PERIOD.roman[v.period]} ka hisaab: Sale ${money(v.sales, 'roman')} (${v.sale_count} entries${v.credit_sales ? `, jis mein udhaar ${money(v.credit_sales, 'roman')}` : ''}). Khareedari ${money(v.purchases, 'roman')}. Kharcha ${money(v.expenses, 'roman')}. ${v.netProfit >= 0 ? `Munafa takreeban ${money(v.netProfit, 'roman')}` : `Nuqsaan takreeban ${money(-v.netProfit, 'roman')}`}.${v.topProduct ? ` Sab se zyada ${productName(v.topProduct, 'roman')} bika.` : ''}`,
    dues_list: v => (v.rows.length ? `Lene hain: ${v.rows.map(r => `${r.name} ${money(r.balance, 'roman')}`).join(', ')}. Kul ${money(v.total, 'roman')}.` : 'Kisi ka udhaar baqi nahi.'),
    dues_one: v => `${v.party} ka baqaya ${money(v.balance, 'roman')} hai.`,
    payables: v => (v.rows.length ? `Dene hain: ${v.rows.map(r => `${r.name} ${money(r.balance, 'roman')}`).join(', ')}. Kul ${money(v.total, 'roman')}.` : 'Kisi supplier ke paise baqi nahi.'),
    cash: v => `Hisaab ke mutabiq galle mein ${money(v.cash, 'roman')} hone chahiye.`,
    undo: v => `↩️ Pichli entry hata di: ${v.text}.`,
    undo_none: () => 'Hatane ke liye koi entry nahi mili.',
    help: () => "Assalam o Alaikum! Main aap ka hisaab rakhta hoon. Bas bol kar bhejein, jaise: '10 kilo cheeni 180 rupay kilo bechi', 'cheeni kitni bachi hai?', 'aaj ka hisaab batao', 'Ahmed ne 500 rupay diye'.",
    unknown: () => "Maaf kijiye, baat samajh nahi aayi. Dobara bolein, jaise: '10 kilo cheeni 180 rupay kilo bechi'.",
    ask_product: () => 'Kaun si cheez thi?',
    ask_quantity: v => `Kitni miqdar thi?${v.product ? ` (${productName(v.product, 'roman')}, jaise 10 ${unitName(v.unit || 'kg', 'roman')})` : ''}`,
    ask_price: v => `${v.intent === 'purchase' ? 'Kis rate pe khareeda' : 'Kis rate pe becha'}? Fi ${unitName(v.unit || 'kg', 'roman')} rate batayein, ya "kul" keh kar poori raqam.`,
    ask_party: v => (v.intent === 'purchase' || v.intent === 'payment_out' ? 'Kis supplier ka naam likhun?' : 'Kis ke naam likhun?'),
    ask_amount: () => 'Kitne rupay?',
    ask_payment_kind: v => `${v.party} ko ${money(v.amount, 'roman')}: ye supplier ko adaigi thi ya dukaan ka kharcha?`,
    confirm: v => `Main ye likhne laga hoon: ${v.text}. Sahi hai? "Haan" ya "Nahi" bolein.`,
    confirm_low_stock: v => `⚠️ Stock mein sirf ${qu(v.stock, v.unit, 'roman')} ${productName(v.product, 'roman')} hai. Phir bhi ${qu(v.qty, v.unit, 'roman')} ki sale likhun? Haan ya Nahi.`,
    confirm_no_stock: v => `⚠️ Stock mein ${productName(v.product, 'roman')} ka koi maal darj nahi. Phir bhi ${qu(v.qty, v.unit, 'roman')} ki sale likhun? Haan ya Nahi. (Maal aaye to "50 kilo ... khareeda" bol dein.)`,
    confirm_new_product: v => `"${productName(v.product, 'roman')}" naya product hai. Isay add karke entry likhun? Haan ya Nahi.`,
    cancelled: () => 'Theek hai, kuch nahi likha.',
    voice_unavailable: () => 'Awaaz samajhne ki service abhi dastyab nahi. Meherbani karke likh kar bhejein.',
    unsupported: () => 'Sirf voice note ya text message bhejein.',
    empty_voice: () => 'Awaaz saaf nahi aayi. Dobara bolein.',
  },
  urdu: {
    sale: v => `✅ فروخت درج ہو گئی: ${qu(v.qty, v.unit, 'urdu')} ${productName(v.product, 'urdu')}، ${money(v.rate, 'urdu')} فی ${unitName(v.unit, 'urdu')}، کل ${money(v.amount, 'urdu')}${v.credit ? ` (${v.party} کے نام ادھار)` : ''}۔ ${productName(v.product, 'urdu')} کا اسٹاک اب ${qu(v.stock, v.unit, 'urdu')} ہے۔${v.low ? ' ⚠️ اسٹاک کم رہ گیا ہے۔' : ''}`,
    purchase: v => `✅ خریداری درج ہو گئی: ${qu(v.qty, v.unit, 'urdu')} ${productName(v.product, 'urdu')}، ${money(v.rate, 'urdu')} فی ${unitName(v.unit, 'urdu')}، کل ${money(v.amount, 'urdu')}${v.credit ? ` (${v.party} کو دینے ہیں)` : ''}۔ اسٹاک اب ${qu(v.stock, v.unit, 'urdu')}۔`,
    stock_in: v => `✅ ${productName(v.product, 'urdu')} کا اسٹاک ${qu(v.qty, v.unit, 'urdu')} بڑھا دیا۔ اب ${qu(v.stock, v.unit, 'urdu')} ہے۔`,
    expense: v => `✅ خرچہ درج ہو گیا: ${money(v.amount, 'urdu')} (${CATEGORY.urdu[v.category] || v.category})۔`,
    payment_in: v => `✅ ${v.party} سے ${money(v.amount, 'urdu')} وصول ہوئے۔ ${v.balance > 0 ? `اب ${v.party} کا بقایا ${money(v.balance, 'urdu')} ہے۔` : v.balance < 0 ? `${v.party} کا ${money(-v.balance, 'urdu')} ایڈوانس آپ کے پاس ہے۔` : `${v.party} کا حساب صاف ہو گیا۔`}`,
    payment_out: v => `✅ ${v.party} کو ${money(v.amount, 'urdu')} ادا کیے۔ ${v.balance > 0 ? `اب انہیں ${money(v.balance, 'urdu')} دینے باقی ہیں۔` : v.balance < 0 ? `یہ ${money(-v.balance, 'urdu')} ایڈوانس لکھا گیا۔` : 'ان کا حساب صاف ہو گیا۔'}`,
    add_product: v => `✅ ${productName(v.product, 'urdu')} شامل ہو گیا${v.price !== null ? `، ریٹ ${money(v.price, 'urdu')} فی ${unitName(v.unit, 'urdu')}` : ''}۔`,
    set_price: v => `✅ ${productName(v.product, 'urdu')} کا ریٹ اب ${money(v.price, 'urdu')} فی ${unitName(v.unit, 'urdu')} ہے۔`,
    stock_one: v => `${productName(v.product, 'urdu')}: ${qu(v.stock, v.unit, 'urdu')} باقی ہے۔${v.low ? ' ⚠️ اسٹاک کم ہے، مال منگوا لیں۔' : ''}`,
    stock_none: v => `${productName(v.product, 'urdu')} کا کوئی ریکارڈ نہیں ملا۔`,
    stock_all: v => (v.items.length ? `اسٹاک: ${v.items.map(i => `${productName(i.name, 'urdu')} ${qu(i.stock_qty, i.unit, 'urdu')}`).join('، ')}۔${v.low.length ? ` ⚠️ کم اسٹاک: ${v.low.map(i => productName(i.name, 'urdu')).join('، ')}۔` : ''}` : 'ابھی کوئی اسٹاک ریکارڈ نہیں ہے۔'),
    report: v => `📊 ${PERIOD.urdu[v.period]} کا حساب: فروخت ${money(v.sales, 'urdu')} (${v.sale_count} اندراج${v.credit_sales ? `، جس میں ادھار ${money(v.credit_sales, 'urdu')}` : ''})۔ خریداری ${money(v.purchases, 'urdu')}۔ خرچہ ${money(v.expenses, 'urdu')}۔ ${v.netProfit >= 0 ? `منافع تقریباً ${money(v.netProfit, 'urdu')}` : `نقصان تقریباً ${money(-v.netProfit, 'urdu')}`}۔`,
    dues_list: v => (v.rows.length ? `لینے ہیں: ${v.rows.map(r => `${r.name} ${money(r.balance, 'urdu')}`).join('، ')}۔ کل ${money(v.total, 'urdu')}۔` : 'کسی کا ادھار باقی نہیں۔'),
    dues_one: v => `${v.party} کا بقایا ${money(v.balance, 'urdu')} ہے۔`,
    payables: v => (v.rows.length ? `دینے ہیں: ${v.rows.map(r => `${r.name} ${money(r.balance, 'urdu')}`).join('، ')}۔ کل ${money(v.total, 'urdu')}۔` : 'کسی سپلائر کے پیسے باقی نہیں۔'),
    cash: v => `حساب کے مطابق گلے میں ${money(v.cash, 'urdu')} ہونے چاہئیں۔`,
    undo: v => `↩️ پچھلا اندراج ہٹا دیا: ${v.text}۔`,
    undo_none: () => 'ہٹانے کے لیے کوئی اندراج نہیں ملا۔',
    help: () => 'السلام علیکم! میں آپ کا حساب رکھتا ہوں۔ بس بول کر بھیجیں، جیسے: "دس کلو چینی ایک سو اسی روپے کلو بیچی"، "چینی کتنی بچی ہے؟"، "آج کا حساب بتاؤ"۔',
    unknown: () => 'معاف کیجیے، بات سمجھ نہیں آئی۔ دوبارہ بولیں، جیسے: "دس کلو چینی ایک سو اسی روپے کلو بیچی"۔',
    ask_product: () => 'کون سی چیز تھی؟',
    ask_quantity: v => `کتنی مقدار تھی؟${v.product ? ` (${productName(v.product, 'urdu')})` : ''}`,
    ask_price: v => `${v.intent === 'purchase' ? 'کس ریٹ پر خریدا' : 'کس ریٹ پر بیچا'}؟ فی ${unitName(v.unit || 'kg', 'urdu')} ریٹ بتائیں، یا "کل" کہہ کر پوری رقم۔`,
    ask_party: v => (v.intent === 'purchase' || v.intent === 'payment_out' ? 'کس سپلائر کا نام لکھوں؟' : 'کس کے نام لکھوں؟'),
    ask_amount: () => 'کتنے روپے؟',
    ask_payment_kind: v => `${v.party} کو ${money(v.amount, 'urdu')}: یہ سپلائر کو ادائیگی تھی یا دکان کا خرچہ؟`,
    confirm: v => `میں یہ لکھنے لگا ہوں: ${v.text}۔ صحیح ہے؟ "ہاں" یا "نہیں" بولیں۔`,
    confirm_low_stock: v => `⚠️ اسٹاک میں صرف ${qu(v.stock, v.unit, 'urdu')} ${productName(v.product, 'urdu')} ہے۔ پھر بھی ${qu(v.qty, v.unit, 'urdu')} کی فروخت لکھوں؟ ہاں یا نہیں۔`,
    confirm_no_stock: v => `⚠️ اسٹاک میں ${productName(v.product, 'urdu')} کا کوئی مال درج نہیں۔ پھر بھی ${qu(v.qty, v.unit, 'urdu')} کی فروخت لکھوں؟ ہاں یا نہیں۔`,
    confirm_new_product: v => `"${productName(v.product, 'urdu')}" نئی چیز ہے۔ اسے شامل کر کے اندراج کروں؟ ہاں یا نہیں۔`,
    cancelled: () => 'ٹھیک ہے، کچھ نہیں لکھا۔',
    voice_unavailable: () => 'آواز سمجھنے کی سروس ابھی دستیاب نہیں۔ مہربانی کر کے لکھ کر بھیجیں۔',
    unsupported: () => 'صرف وائس نوٹ یا ٹیکسٹ بھیجیں۔',
    empty_voice: () => 'آواز صاف نہیں آئی۔ دوبارہ بولیں۔',
  },
  hindi: {
    sale: v => `✅ बिक्री दर्ज: ${qu(v.qty, v.unit, 'hindi')} ${productName(v.product, 'hindi')}, ${money(v.rate, 'hindi')} प्रति ${unitName(v.unit, 'hindi')}, कुल ${money(v.amount, 'hindi')}${v.credit ? ` (${v.party} के नाम उधार)` : ''}। ${productName(v.product, 'hindi')} का स्टॉक अब ${qu(v.stock, v.unit, 'hindi')} है।${v.low ? ' ⚠️ स्टॉक कम बचा है।' : ''}`,
    purchase: v => `✅ खरीद दर्ज: ${qu(v.qty, v.unit, 'hindi')} ${productName(v.product, 'hindi')}, ${money(v.rate, 'hindi')} प्रति ${unitName(v.unit, 'hindi')}, कुल ${money(v.amount, 'hindi')}${v.credit ? ` (${v.party} को देने हैं)` : ''}। स्टॉक अब ${qu(v.stock, v.unit, 'hindi')}।`,
    stock_in: v => `✅ ${productName(v.product, 'hindi')} का स्टॉक ${qu(v.qty, v.unit, 'hindi')} बढ़ा दिया। अब ${qu(v.stock, v.unit, 'hindi')} है।`,
    expense: v => `✅ खर्च दर्ज: ${money(v.amount, 'hindi')} (${CATEGORY.hindi[v.category] || v.category})।`,
    payment_in: v => `✅ ${v.party} से ${money(v.amount, 'hindi')} मिले। ${v.balance > 0 ? `अब ${v.party} का बकाया ${money(v.balance, 'hindi')} है।` : v.balance < 0 ? `${v.party} का ${money(-v.balance, 'hindi')} एडवांस आपके पास है।` : `${v.party} का हिसाब साफ़ हो गया।`}`,
    payment_out: v => `✅ ${v.party} को ${money(v.amount, 'hindi')} दिए। ${v.balance > 0 ? `अब उन्हें ${money(v.balance, 'hindi')} देने बाकी हैं।` : v.balance < 0 ? `यह ${money(-v.balance, 'hindi')} एडवांस लिखा गया।` : 'उनका हिसाब साफ़ हो गया।'}`,
    add_product: v => `✅ ${productName(v.product, 'hindi')} जोड़ दिया${v.price !== null ? `, भाव ${money(v.price, 'hindi')} प्रति ${unitName(v.unit, 'hindi')}` : ''}।`,
    set_price: v => `✅ ${productName(v.product, 'hindi')} का भाव अब ${money(v.price, 'hindi')} प्रति ${unitName(v.unit, 'hindi')} है।`,
    stock_one: v => `${productName(v.product, 'hindi')}: ${qu(v.stock, v.unit, 'hindi')} बाकी है।${v.low ? ' ⚠️ स्टॉक कम है।' : ''}`,
    stock_none: v => `${productName(v.product, 'hindi')} का कोई रिकॉर्ड नहीं मिला।`,
    stock_all: v => (v.items.length ? `स्टॉक: ${v.items.map(i => `${productName(i.name, 'hindi')} ${qu(i.stock_qty, i.unit, 'hindi')}`).join(', ')}।${v.low.length ? ` ⚠️ कम स्टॉक: ${v.low.map(i => productName(i.name, 'hindi')).join(', ')}।` : ''}` : 'अभी कोई स्टॉक रिकॉर्ड नहीं है।'),
    report: v => `📊 ${PERIOD.hindi[v.period]} का हिसाब: बिक्री ${money(v.sales, 'hindi')} (${v.sale_count} एंट्री${v.credit_sales ? `, जिसमें उधार ${money(v.credit_sales, 'hindi')}` : ''})। खरीद ${money(v.purchases, 'hindi')}। खर्च ${money(v.expenses, 'hindi')}। ${v.netProfit >= 0 ? `मुनाफा लगभग ${money(v.netProfit, 'hindi')}` : `घाटा लगभग ${money(-v.netProfit, 'hindi')}`}।`,
    dues_list: v => (v.rows.length ? `लेने हैं: ${v.rows.map(r => `${r.name} ${money(r.balance, 'hindi')}`).join(', ')}। कुल ${money(v.total, 'hindi')}।` : 'किसी का उधार बाकी नहीं।'),
    dues_one: v => `${v.party} का बकाया ${money(v.balance, 'hindi')} है।`,
    payables: v => (v.rows.length ? `देने हैं: ${v.rows.map(r => `${r.name} ${money(r.balance, 'hindi')}`).join(', ')}। कुल ${money(v.total, 'hindi')}।` : 'किसी सप्लायर के पैसे बाकी नहीं।'),
    cash: v => `हिसाब के अनुसार गल्ले में ${money(v.cash, 'hindi')} होने चाहिए।`,
    undo: v => `↩️ पिछली एंट्री हटा दी: ${v.text}।`,
    undo_none: () => 'हटाने के लिए कोई एंट्री नहीं मिली।',
    help: () => 'नमस्ते! मैं आपका हिसाब रखता हूँ। बस बोलकर भेजिए, जैसे: "दस किलो चीनी 180 रुपये किलो बेची", "चीनी कितनी बची है?", "आज का हिसाब बताओ"।',
    unknown: () => 'माफ़ कीजिए, बात समझ नहीं आई। फिर से बोलिए, जैसे: "दस किलो चीनी 180 रुपये किलो बेची"।',
    ask_product: () => 'कौन सा सामान था?',
    ask_quantity: v => `कितनी मात्रा थी?${v.product ? ` (${productName(v.product, 'hindi')})` : ''}`,
    ask_price: v => `${v.intent === 'purchase' ? 'किस भाव पर खरीदा' : 'किस भाव पर बेचा'}? प्रति ${unitName(v.unit || 'kg', 'hindi')} भाव बताइए, या "कुल" कहकर पूरी रकम।`,
    ask_party: v => (v.intent === 'purchase' || v.intent === 'payment_out' ? 'किस सप्लायर का नाम लिखूँ?' : 'किसके नाम लिखूँ?'),
    ask_amount: () => 'कितने रुपये?',
    ask_payment_kind: v => `${v.party} को ${money(v.amount, 'hindi')}: यह सप्लायर को भुगतान था या दुकान का खर्च?`,
    confirm: v => `मैं यह लिखने जा रहा हूँ: ${v.text}। सही है? "हाँ" या "नहीं" बोलिए।`,
    confirm_low_stock: v => `⚠️ स्टॉक में सिर्फ ${qu(v.stock, v.unit, 'hindi')} ${productName(v.product, 'hindi')} है। फिर भी ${qu(v.qty, v.unit, 'hindi')} की बिक्री लिखूँ? हाँ या नहीं।`,
    confirm_no_stock: v => `⚠️ स्टॉक में ${productName(v.product, 'hindi')} का कोई माल दर्ज नहीं। फिर भी ${qu(v.qty, v.unit, 'hindi')} की बिक्री लिखूँ? हाँ या नहीं।`,
    confirm_new_product: v => `"${productName(v.product, 'hindi')}" नया सामान है। इसे जोड़कर एंट्री लिखूँ? हाँ या नहीं।`,
    cancelled: () => 'ठीक है, कुछ नहीं लिखा।',
    voice_unavailable: () => 'आवाज़ समझने की सेवा अभी उपलब्ध नहीं है। कृपया लिखकर भेजिए।',
    unsupported: () => 'सिर्फ वॉइस नोट या टेक्स्ट भेजिए।',
    empty_voice: () => 'आवाज़ साफ़ नहीं आई। फिर से बोलिए।',
  },
};

export function reply(key, lang, vars = {}) {
  const table = T[L(lang)];
  return (table[key] || T.roman[key])(vars);
}

/** Text for speech: no emoji, "Rs 1,800" read as "1800 rupay". */
export function speakable(text, lang) {
  let s = text.replace(/[✅⚠️📊↩️❓]/gu, '').replace(/️/g, '');
  s = s.replace(/Rs (\d[\d,.]*)/g, (_, n) => `${n.replace(/,/g, '')} rupay`).replace(/(\d),(\d)/g, '$1$2');
  s = s.replace(/×/g, L(lang) === 'roman' ? ' ke hisaab se, ' : ' ');
  return s.replace(/\s+/g, ' ').trim();
}
