import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const files = readdirSync('out', { recursive: true });
const read = path => readFileSync(join('out', path), 'utf8');

test('every exported HTML file fits in 300 KB', () => {
  const pages = files.filter(file => file.endsWith('.html'));
  assert.ok(pages.includes('index.html'));
  for (const page of pages) {
    const size = Buffer.byteLength(read(page));
    assert.ok(size <= 300_000, `${page}: ${size} bytes`);
  }
});

test('only the two content-addressed indexes contain search data', () => {
  const indexes = files.filter(file => file.startsWith('search/') && file.endsWith('.json')).sort();
  assert.equal(indexes.length, 2);
  const samples = indexes.map((file, i) => {
    const language = i === 0 ? 'en' : 'zh';
    const json = read(file);
    const hash = createHash('sha256').update(json).digest('hex').slice(0, 16);
    assert.equal(file, `search/${language}.${hash}.json`);
    const entries = JSON.parse(json);
    assert.ok(entries.length && entries.every(entry => entry.language === language));
    const sample = entries.find(entry => !entry.href.includes('#') && entry.text.length > 200);
    return sample.text.slice(0, 160);
  });
  for (const file of files.filter(file => /\.(html|txt|rsc)$|\/page-[0-9a-f]+\.js$/.test(file) && !/^llms(-full)?\.txt$/.test(file))) {
    const body = read(file);
    for (const sample of samples) assert.ok(!body.includes(sample), `Search text in ${file}`);
    assert.doesNotMatch(body, /"context":"[^"]*","text":/, file);
    if (file.endsWith('.html') && body.includes('class="search-trigger"')) {
      const page = body.replace(/<script src="(\/_next\/static\/chunks\/page-[0-9a-f]+\.js)"><\/script>/, (_, url) => read(url));
      assert.ok(page.includes('/' + indexes[file.startsWith('zh') ? 1 : 0]), file);
    }
  }
});
