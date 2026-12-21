// One queue per shop: messages from the same number are handled strictly in order, so two
// voice notes sent quickly can never update the same stock at the same time. Different
// shops run in parallel. (With several servers, a Redis/BullMQ queue keyed by number does this.)
const chains = new Map();

export function enqueue(key, job) {
  const prev = chains.get(key) || Promise.resolve();
  const next = prev.catch(() => {}).then(job);
  chains.set(key, next);
  next.finally(() => { if (chains.get(key) === next) chains.delete(key); }).catch(() => {});
  return next;
}
