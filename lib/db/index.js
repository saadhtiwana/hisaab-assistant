import { PGlite } from '@electric-sql/pglite';
import { mkdirSync } from 'node:fs';
import { config } from '../config.js';
import { SCHEMA } from './schema.js';

/**
 * PostgreSQL compiled to WebAssembly (PGlite): a real Postgres with transactions and
 * constraints, stored in a folder, so the prototype needs no database server.
 * In production the same SQL runs on a managed PostgreSQL instance.
 */
export async function openDb(dataDir = config.dataDir) {
  if (dataDir !== 'memory') mkdirSync(dataDir, { recursive: true });
  const db = dataDir === 'memory' ? new PGlite() : new PGlite(dataDir);
  await db.exec(SCHEMA);
  return db;
}

/** Postgres NUMERIC comes back as a string; convert the listed columns to numbers. */
export function nums(row, ...cols) {
  if (!row) return row;
  const out = { ...row };
  for (const c of cols) if (out[c] !== null && out[c] !== undefined) out[c] = Number(out[c]);
  return out;
}
