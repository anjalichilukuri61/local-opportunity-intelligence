// Remembers what was read from a link until the person submits it, so the admin can
// compare it with what was submitted. Kept on the server so a request cannot fake it.
const KEEP_MS = 60 * 60 * 1000;
const MAX_ENTRIES = 500;
const entries = new Map();

exports.set = (userId, key, value) => {
  entries.delete(`${userId}|${key}`);
  if (entries.size >= MAX_ENTRIES) entries.delete(entries.keys().next().value);
  entries.set(`${userId}|${key}`, { ...value, at: new Date() });
};

exports.get = (userId, key) => {
  const entry = entries.get(`${userId}|${key}`);
  return entry && Date.now() - entry.at.getTime() < KEEP_MS ? entry : undefined;
};
