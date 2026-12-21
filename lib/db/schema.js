// Kept as a JS string so the bundler ships it with the server code.
export const SCHEMA = `
-- One row per WhatsApp number: every shop is a separate tenant.
CREATE TABLE IF NOT EXISTS businesses (
  id          SERIAL PRIMARY KEY,
  wa_number   TEXT NOT NULL UNIQUE,
  name        TEXT,
  language    TEXT NOT NULL DEFAULT 'roman',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS products (
  id            SERIAL PRIMARY KEY,
  business_id   INT NOT NULL REFERENCES businesses(id),
  name          TEXT NOT NULL,                 -- canonical name, e.g. 'cheeni'
  unit          TEXT NOT NULL DEFAULT 'pcs',   -- kg, l, pcs, dozen, packet, bag, box, bottle
  stock_qty     NUMERIC(14,3) NOT NULL DEFAULT 0,
  avg_cost      NUMERIC(14,2) NOT NULL DEFAULT 0,  -- moving average purchase cost per unit
  sale_price    NUMERIC(14,2),
  low_stock_at  NUMERIC(14,3) NOT NULL DEFAULT 5,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (business_id, name)
);

-- Customers and suppliers. Balances are computed from transactions, never stored.
CREATE TABLE IF NOT EXISTS parties (
  id           SERIAL PRIMARY KEY,
  business_id  INT NOT NULL REFERENCES businesses(id),
  name         TEXT NOT NULL,
  kind         TEXT NOT NULL CHECK (kind IN ('customer', 'supplier')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (business_id, name, kind)
);

-- The ledger. Every business event is one row; corrections void a row instead of deleting it.
CREATE TABLE IF NOT EXISTS transactions (
  id            SERIAL PRIMARY KEY,
  business_id   INT NOT NULL REFERENCES businesses(id),
  kind          TEXT NOT NULL CHECK (kind IN ('sale','purchase','expense','payment_in','payment_out','stock_in')),
  payment_mode  TEXT NOT NULL DEFAULT 'cash' CHECK (payment_mode IN ('cash','credit','none')),
  product_id    INT REFERENCES products(id),
  party_id      INT REFERENCES parties(id),
  quantity      NUMERIC(14,3),
  unit          TEXT,
  unit_price    NUMERIC(14,2),
  amount        NUMERIC(14,2) NOT NULL DEFAULT 0,
  cogs          NUMERIC(14,2) NOT NULL DEFAULT 0,   -- cost of goods sold, for profit
  category      TEXT,
  note          TEXT,
  message_id    INT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  voided_at     TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS tx_business_time ON transactions (business_id, created_at);

-- Every inbound and outbound message, for audit and for idempotency.
CREATE TABLE IF NOT EXISTS messages (
  id              SERIAL PRIMARY KEY,
  business_id     INT NOT NULL REFERENCES businesses(id),
  wa_message_id   TEXT UNIQUE,        -- WhatsApp may deliver the same webhook twice
  channel         TEXT NOT NULL,      -- whatsapp | simulator
  kind            TEXT NOT NULL,      -- audio | text
  transcript      TEXT,
  language        TEXT,
  intent          TEXT,
  parser          TEXT,               -- rules | llm
  reply           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- A half-finished command waiting for a clarification or a yes/no answer.
CREATE TABLE IF NOT EXISTS pending_actions (
  business_id  INT PRIMARY KEY REFERENCES businesses(id),
  command      JSONB NOT NULL,
  awaiting     TEXT NOT NULL,          -- a field name, or 'confirm'
  expires_at   TIMESTAMPTZ NOT NULL
);
`;
