// Turns a transcript into a clean token list: digits unified, number words turned into
// numbers ("do sau" -> 200, "ڈیڑھ" -> 1.5, "पाँच" -> 5) and punctuation removed.
import { UNIT_WORDS, MONEY_WORDS, PRODUCTS } from './lexicon.js';

const DIGIT_MAP = { '۰': 0, '۱': 1, '۲': 2, '۳': 3, '۴': 4, '۵': 5, '۶': 6, '۷': 7, '۸': 8, '۹': 9, '٠': 0, '١': 1, '٢': 2, '٣': 3, '٤': 4, '٥': 5, '٦': 6, '٧': 7, '٨': 8, '٩': 9, '०': 0, '१': 1, '२': 2, '३': 3, '४': 4, '५': 5, '६': 6, '७': 7, '८': 8, '९': 9 };

const SMALL = {
  ek: 1, aik: 1, ik: 1, do: 2, teen: 3, tin: 3, char: 4, chaar: 4, panch: 5, paanch: 5, panj: 5, chay: 6, chhe: 6, che: 6, chhay: 6, cheh: 6, saat: 7, sat: 7, aath: 8, ath: 8, nau: 9, das: 10, dus: 10,
  gyarah: 11, gyara: 11, barah: 12, bara: 12, terah: 13, tera: 13, chaudah: 14, chauda: 14, pandrah: 15, pandra: 15, solah: 16, sola: 16, satrah: 17, satra: 17, atharah: 18, athara: 18, unnees: 19, unees: 19,
  bees: 20, pachees: 25, pacchees: 25, tees: 30, paintees: 35, chalees: 40, chaalees: 40, pachas: 50, pachaas: 50, saath: 60, sattar: 70, assi: 80, nabbe: 90, nawwe: 90,
  adha: 0.5, aadha: 0.5, aadhi: 0.5, dedh: 1.5, derh: 1.5, dhai: 2.5, dhaai: 2.5, sawa: 1.25, saade: 0, sadhe: 0,
  'ایک': 1, 'دو': 2, 'تین': 3, 'چار': 4, 'پانچ': 5, 'چھ': 6, 'سات': 7, 'آٹھ': 8, 'نو': 9, 'دس': 10, 'گیارہ': 11, 'بارہ': 12, 'پندرہ': 15, 'بیس': 20, 'پچیس': 25, 'تیس': 30, 'چالیس': 40, 'پچاس': 50, 'ساٹھ': 60, 'ستر': 70, 'اسی': 80, 'نوے': 90, 'آدھا': 0.5, 'آدھی': 0.5, 'ڈیڑھ': 1.5, 'ڈھائی': 2.5,
  'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'छह': 6, 'छः': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'दस': 10, 'ग्यारह': 11, 'बारह': 12, 'पंद्रह': 15, 'बीस': 20, 'पच्चीस': 25, 'तीस': 30, 'चालीस': 40, 'पचास': 50, 'साठ': 60, 'सत्तर': 70, 'अस्सी': 80, 'नब्बे': 90, 'आधा': 0.5, 'आधी': 0.5, 'डेढ़': 1.5, 'ढाई': 2.5,
};
const MULT = { sau: 100, so: 100, 'سو': 100, 'सौ': 100, hazar: 1000, hazaar: 1000, hajar: 1000, thousand: 1000, 'ہزار': 1000, 'हज़ार': 1000, 'हजार': 1000, lakh: 100000, lac: 100000, 'لاکھ': 100000, 'लाख': 100000 };
// Number words that are also ordinary words ("do" = give, "saath" = with, "nau" ...):
// read them as numbers only when a unit, money word, product or another number follows.
const AMBIGUOUS = new Set(['do', 'so', 'saath', 'sat', 'che', 'tin', 'ath', 'nau', 'ik', 'نو', 'دو', 'सात', 'दो']);

const UNIT_SET = new Set(Object.values(UNIT_WORDS).flat());
const MONEY_SET = new Set(MONEY_WORDS);
const PRODUCT_FIRST_WORDS = new Set(Object.values(PRODUCTS).flatMap(p => p.aliases.map(a => a.split(' ')[0])));

export function detectScript(text) {
  const arabic = (text.match(/[؀-ۿ]/g) || []).length;
  const deva = (text.match(/[ऀ-ॿ]/g) || []).length;
  const latin = (text.match(/[a-zA-Z]/g) || []).length;
  if (arabic > deva && arabic > latin) return 'urdu';
  if (deva > arabic && deva > latin) return 'hindi';
  return 'roman';
}

const isNumTok = t => /^\d+(\.\d+)?$/.test(t);
const numberLike = t => isNumTok(t) || t in SMALL || t in MULT;

function tokenize(text) {
  let s = text.normalize('NFKC');
  s = s.replace(/[۰-۹٠-٩०-९]/g, d => String(DIGIT_MAP[d]));
  s = s.replace(/(\d),(\d{3})/g, '$1$2');               // 1,800 -> 1800
  s = s.replace(/rs\.?\s*(\d)/gi, 'rs $1');              // Rs.180 -> rs 180
  s = s.replace(/(\d)\s*\/\s*-/g, '$1');                 // 180/- -> 180
  s = s.replace(/(\d)(kg|kilo|g|l|rs)\b/gi, '$1 $2');    // 10kg -> 10 kg
  s = s.toLowerCase();
  s = s.replace(/[؟?!,،۔.;:"'()\[\]{}…|]/g, m => (m === '.' ? '.' : ' '));
  s = s.replace(/(\D)\.|\.(\D)/g, '$1 $2');              // keep decimal points only
  return s.split(/\s+/).filter(Boolean);
}

/** Collapses runs of number words into a single numeric token. */
function foldNumbers(tokens) {
  const out = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (!numberLike(t)) { out.push(t); continue; }
    if (AMBIGUOUS.has(t)) {
      const nx = tokens[i + 1];
      const ok = nx && (UNIT_SET.has(nx) || MONEY_SET.has(nx) || PRODUCT_FIRST_WORDS.has(nx) || nx in MULT || nx in SMALL || isNumTok(nx));
      if (!ok) { out.push(t); continue; }
    }
    // read a run such as "ek hazaar paanch sau" or "2 hazaar" or "saade teen sau"
    let total = 0, current = 0, j = i, saade = false, sawa = false;
    while (j < tokens.length && numberLike(tokens[j])) {
      const w = tokens[j];
      if (w === 'saade' || w === 'sadhe') { saade = true; j++; continue; }
      if (w === 'sawa' && j + 1 < tokens.length && numberLike(tokens[j + 1])) { sawa = true; j++; continue; }
      if (w in MULT) {
        let base = current || 1;
        if (saade) { base += 0.5; saade = false; }
        if (sawa) { base += 0.25; sawa = false; }
        current = base * MULT[w];
        if (MULT[w] >= 1000) { total += current; current = 0; }
      } else {
        const v = isNumTok(w) ? Number(w) : SMALL[w];
        current += v;
      }
      j++;
    }
    if (saade) current += 0.5;
    out.push(String(total + current));
    i = j - 1;
  }
  return out;
}

export function normalize(text) {
  const script = detectScript(text || '');
  const tokens = foldNumbers(tokenize(text || ''));
  return { script, tokens, text: tokens.join(' ') };
}
