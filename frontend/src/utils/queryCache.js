// A small in-memory cache for API data. Pages show stored data at once and, when it is
// older than its "stale time", refresh it in the background. Nothing is kept across a
// full page reload or after sign-out.
const entries = new Map(); // key -> { data, at }
const running = new Map(); // key -> { id, promise }  (one request per key at a time)
let generation = 0;        // raised on sign-out, so late answers for the old user are dropped
let counter = 0;

export const STALE_MS = 60 * 1000;

export const getEntry = (key) => entries.get(key);
export const isFresh = (entry, staleMs = STALE_MS) => !!entry && Date.now() - entry.at < staleMs;

// Runs the request once even if several components ask for the same key.
// force: always start a new request (used after the person changes something).
export function fetchQuery(key, fetcher, { force = false } = {}) {
  if (!force && running.has(key)) return running.get(key).promise;
  const id = ++counter;
  const mine = generation;
  const promise = fetcher()
    .then((data) => {
      if (mine === generation && running.get(key)?.id === id) entries.set(key, { data, at: Date.now() });
      return data;
    })
    .finally(() => {
      if (running.get(key)?.id === id) running.delete(key);
    });
  running.set(key, { id, promise });
  return promise;
}

// Forget stored data (and requests already on their way) for keys starting with a prefix,
// so the next visit loads fresh data.
export function invalidate(...prefixes) {
  for (const map of [entries, running]) {
    for (const key of [...map.keys()]) {
      if (prefixes.some((prefix) => key.startsWith(prefix))) map.delete(key);
    }
  }
}

export function clearCache() {
  entries.clear();
  running.clear();
  generation += 1;
}
