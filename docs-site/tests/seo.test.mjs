import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readRepositoryDocuments } from '../lib/repository-docs.ts';
import { siteUrl, documentAlternates, documentMetadata } from '../lib/seo.ts';
const documents = readRepositoryDocuments();

test('document canonical and social URLs belong to the independent docs site', () => {
  const metadata = documentMetadata('en', ['guides', 'contract-quickstart']);
  assert.equal(siteUrl.origin, 'https://docs.bombyx.network');
  assert.equal(new URL(metadata.alternates.canonical, siteUrl).href, 'https://docs.bombyx.network/guides/contract-quickstart');
  assert.equal(metadata.openGraph.url, metadata.alternates.canonical);
  assert.match(metadata.title.absolute, /Bombyx Docs$/);
  assert.equal(metadata.twitter.title, metadata.title.absolute);
  assert.equal(new URL(metadata.openGraph.images[0].url, siteUrl).origin, siteUrl.origin);
});

test('language alternates reference real translations, not English fallback copies', () => {
  for (const document of documents) {
    const alternates = documentAlternates(document.href, documents);
    for (const [language, href] of Object.entries(alternates.languages)) {
      if (language === 'x-default') continue;
      const target = documents.find(d => d.href === href);
      assert.ok(target, href);
      if (language === 'zh-CN') assert.ok(!target.sourcePath.startsWith('docs/en/'), href);
    }
    if (document.language === 'zh' && document.sourcePath.startsWith('docs/en/')) {
      assert.equal(alternates.canonical, document.href.slice(3));
      assert.equal(alternates.languages['zh-CN'], undefined);
    }
  }
});

test('Chinese home and translated articles have localized social metadata', () => {
  const home = documentMetadata('zh');
  assert.equal(home.alternates.canonical, '/zh');
  assert.equal(home.openGraph.locale, 'zh_CN');
  assert.match(home.title.absolute, /文档/);
  const article = documents.find(d => d.language === 'zh' && !d.sourcePath.startsWith('docs/en/'));
  const metadata = documentMetadata('zh', article.href.slice(4).split('/'));
  assert.equal(metadata.alternates.canonical, article.href);
  assert.equal(metadata.openGraph.type, 'article');
  assert.equal(metadata.openGraph.locale, 'zh_CN');
});
