import { openDb } from '../db/index.js';

// One database per server instance, shared by all requests (and kept across dev reloads).
export function getDb() {
  globalThis.__hisaabDb ??= openDb();
  return globalThis.__hisaabDb;
}
