// Pending commands live in the database (not in memory), so a clarification survives
// a restart and works the same when several server instances share one database.
import { config } from '../config.js';

export async function getPending(db, bid) {
  const r = await db.query('SELECT * FROM pending_actions WHERE business_id = $1 AND expires_at > now()', [bid]);
  return r.rows[0] ? { command: r.rows[0].command, awaiting: r.rows[0].awaiting } : null;
}
export async function setPending(db, bid, command, awaiting) {
  await db.query(
    `INSERT INTO pending_actions (business_id, command, awaiting, expires_at)
     VALUES ($1, $2, $3, now() + make_interval(mins => $4))
     ON CONFLICT (business_id) DO UPDATE SET command = EXCLUDED.command, awaiting = EXCLUDED.awaiting, expires_at = EXCLUDED.expires_at`,
    [bid, JSON.stringify(command), awaiting, config.pendingTtlMinutes]);
}
export async function clearPending(db, bid) {
  await db.query('DELETE FROM pending_actions WHERE business_id = $1', [bid]);
}
