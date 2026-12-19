import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadSearch } from '../lib/load-search.ts';

test('pending and successful requests are reused only for the same index URL', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async url => Response.json([{ href: url }]));
  const pending = loadSearch('/search/en.1.json');
  assert.equal(loadSearch('/search/en.1.json'), pending);
  const entries = await pending;
  assert.equal(await loadSearch('/search/en.1.json'), entries);
  assert.equal(fetch.mock.callCount(), 1);
  await loadSearch('/search/zh.1.json');
  await loadSearch('/search/en.2.json');
  assert.equal(fetch.mock.callCount(), 3);
});

test('network, HTTP and JSON failures all allow a retry', async t => {
  const url = '/search/en.3.json';
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json([]));
  fetch.mock.mockImplementationOnce(async () => { throw new TypeError('offline'); });
  await assert.rejects(loadSearch(url), /offline/);
  fetch.mock.mockImplementationOnce(async () => new Response(null, { status: 503 }));
  await assert.rejects(loadSearch(url), /503/);
  fetch.mock.mockImplementationOnce(async () => new Response('<html>'));
  await assert.rejects(loadSearch(url), SyntaxError);
  assert.deepEqual(await loadSearch(url), []);
});
