// Run with: npm test   (no browser or server needed)
import test from 'node:test';
import assert from 'node:assert';
import { fetchQuery, getEntry, isFresh, invalidate, clearCache } from '../src/utils/queryCache.js';

const later = (value, ms = 10) => new Promise((resolve) => setTimeout(() => resolve(value), ms));

test.beforeEach(() => clearCache());

test('the same request is made once, and the answer is stored', async () => {
  let calls = 0;
  const get = () => { calls += 1; return later(['a']); };
  const [one, two] = await Promise.all([fetchQuery('/list', get), fetchQuery('/list', get)]);
  assert.deepStrictEqual([one, two, calls], [['a'], ['a'], 1]);
  assert.deepStrictEqual(getEntry('/list').data, ['a']);
});

test('stored data is fresh only for its stale time', async () => {
  await fetchQuery('/list', () => later(1));
  assert.ok(isFresh(getEntry('/list'), 1000));
  await later(null, 30);
  assert.ok(!isFresh(getEntry('/list'), 20));
  assert.ok(!isFresh(undefined));
});

test('a failed request stores nothing', async () => {
  await assert.rejects(fetchQuery('/bad', () => Promise.reject(new Error('down'))));
  assert.strictEqual(getEntry('/bad'), undefined);
});

test('a forced request wins over an older one still on its way', async () => {
  const old = fetchQuery('/list', () => later('old', 40));
  const fresh = fetchQuery('/list', () => later('new', 5), { force: true });
  assert.strictEqual(await fresh, 'new');
  await old;
  assert.strictEqual(getEntry('/list').data, 'new');
});

test('invalidate forgets matching keys only, including requests already running', async () => {
  await Promise.all(['/opportunities?page=1', '/opportunities/trending', '/bookmarks'].map((k) => fetchQuery(k, () => later(k))));
  const running = fetchQuery('/opportunities/recommended', () => later('before the change', 30));
  invalidate('/opportunities');
  assert.strictEqual(getEntry('/opportunities?page=1'), undefined);
  assert.strictEqual(getEntry('/opportunities/trending'), undefined);
  assert.ok(getEntry('/bookmarks'));
  await running;
  assert.strictEqual(getEntry('/opportunities/recommended'), undefined, 'an answer from before the change is not kept');
});

test('answers that arrive after sign-out are not kept for the next person', async () => {
  const slow = fetchQuery('/bookmarks', () => later(['first person'], 30));
  clearCache();
  await slow;
  assert.strictEqual(getEntry('/bookmarks'), undefined);
});
