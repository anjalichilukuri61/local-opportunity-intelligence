// Slows password guessing. Kept in memory, so it resets when the server restarts.
const WINDOW_MS = 15 * 60 * 1000;
const failures = new Map();

const current = (key) => {
  const entry = failures.get(key);
  if (entry && Date.now() - entry.since > WINDOW_MS) failures.delete(key);
  return failures.get(key);
};

const limits = (ip, email) => [[`${ip}|${email}`, 5], [ip, 20]];

module.exports = {
  isBlocked: (ip, email) => limits(ip, email).some(([key, max]) => (current(key)?.count || 0) >= max),
  fail: (ip, email) => limits(ip, email).forEach(([key]) => {
    const entry = current(key) || { count: 0, since: Date.now() };
    entry.count += 1;
    failures.set(key, entry);
  }),
  succeed: (ip, email) => failures.delete(`${ip}|${email}`),
};
