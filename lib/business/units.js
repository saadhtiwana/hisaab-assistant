// Converts a spoken quantity into the unit the product is stocked in.
const FACTORS = { 'g>kg': 0.001, 'kg>g': 1000, 'ml>l': 0.001, 'l>ml': 1000, 'dozen>pcs': 12, 'pcs>dozen': 1 / 12 };

export function convertQty(qty, from, to) {
  if (!from || !to || from === to) return qty;
  const f = FACTORS[`${from}>${to}`];
  return f ? round3(qty * f) : qty; // unrelated units (e.g. packet vs kg): keep the number as spoken
}
export const round2 = n => Math.round(n * 100) / 100;
export const round3 = n => Math.round(n * 1000) / 1000;
