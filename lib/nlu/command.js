import { z } from 'zod';

// The single structured "command" that both the rule parser and the LLM parser produce.
// Everything after parsing (validation, clarification, the ledger) works on this shape only.
export const INTENTS = [
  'sale', 'purchase', 'expense', 'payment_in', 'payment_out', 'stock_in', 'add_product', 'set_price',
  'query_stock', 'query_report', 'query_dues', 'query_payables', 'query_cash',
  'undo', 'help', 'unknown',
];
export const UNITS = ['kg', 'g', 'l', 'ml', 'pcs', 'dozen', 'packet', 'bag', 'box', 'bottle'];

export const commandSchema = z.object({
  intent: z.enum(INTENTS),
  product: z.string().nullable().default(null),
  quantity: z.number().positive().nullable().default(null),
  unit: z.enum(UNITS).nullable().default(null),
  unitPrice: z.number().nonnegative().nullable().default(null),
  total: z.number().nonnegative().nullable().default(null),
  amount: z.number().nonnegative().nullable().default(null),
  party: z.string().nullable().default(null),
  partyRole: z.enum(['customer', 'supplier']).nullable().default(null),
  paymentMode: z.enum(['cash', 'credit']).default('cash'),
  category: z.string().nullable().default(null),
  period: z.enum(['today', 'yesterday', 'week', 'month']).default('today'),
  confidence: z.number().min(0).max(1).default(0.8),
  ambiguity: z.string().nullable().default(null),
});

export const emptyCommand = (intent = 'unknown') => commandSchema.parse({ intent });

/** Fields that must be known before a command can be executed. */
export function missingFields(cmd) {
  const miss = [];
  const priced = cmd.unitPrice !== null || cmd.total !== null;
  switch (cmd.intent) {
    case 'sale':
    case 'purchase':
      if (!cmd.product) miss.push('product');
      if (cmd.quantity === null) miss.push('quantity');
      if (!priced) miss.push('price');
      if (cmd.paymentMode === 'credit' && !cmd.party) miss.push('party');
      break;
    case 'expense':
      if (cmd.amount === null) miss.push('amount');
      break;
    case 'payment_in':
    case 'payment_out':
      if (!cmd.party) miss.push('party');
      if (cmd.amount === null) miss.push('amount');
      break;
    case 'stock_in':
      if (!cmd.product) miss.push('product');
      if (cmd.quantity === null) miss.push('quantity');
      break;
    case 'add_product':
      if (!cmd.product) miss.push('product');
      break;
    case 'set_price':
      if (!cmd.product) miss.push('product');
      if (cmd.unitPrice === null) miss.push('price');
      break;
    default:
  }
  return miss;
}
