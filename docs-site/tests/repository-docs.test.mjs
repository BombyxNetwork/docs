import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, symlinkSync, writeFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import { documentParams, documentRoute, headingIds, readRepositoryDocuments, repositoryMarkdown, repositorySourceUrl, requiredSources, resolveDocumentLink } from '../lib/repository-docs.ts';
import { navigationGroups, languageHref } from '../lib/navigation.ts';
import { searchDocs } from '../lib/search.ts';
import { contentsHeadings, sdkReferenceHref, sdkReferenceLanguage, sdkSearchTextLimit, sdkSectionId } from '../lib/sdk-reference.ts';
import { sites } from '../lib/sites.ts';
const parser = unified().use(remarkParse).use(remarkGfm);
const root = path.resolve('..');
function sources() {
  return ['docs/en/guides', 'docs/en/specs', 'docs/en/tutorials', 'docs/en/concepts', 'docs/en/reference', 'docs/reference', 'docs/guides', 'docs/specs', 'docs/concepts', 'docs/tutorials'].flatMap(directory => existsSync(path.join(root, directory)) ? readdirSync(path.join(root, directory), { withFileTypes: true }).filter(entry => entry.isFile() && entry.name.endsWith('.md')).map(entry => `${directory}/${entry.name}`) : []);
}

test('every Markdown file has a language-specific static route, without tutorial code', () => {
  const docs = readRepositoryDocuments(root);
  assert.deepEqual(new Set(docs.map(d => d.sourcePath)), new Set(sources()));
  assert.ok(requiredSources.every(source => sources().includes(source)));
  for (const language of ['en', 'zh']) {
    const params = documentParams(docs, language);
    const routes = params.map(({ slug }) => `${language === 'zh' ? '/zh' : ''}${slug.length ? `/${slug.join('/')}` : language === 'en' ? '/' : ''}`);
    for (const doc of docs.filter(d => d.language === language)) {
      const source = doc.sourcePath.replace(/^docs\/(en\/)?/, '').replace(/\.md$/, '');
      assert.equal(doc.href, `${language === 'zh' ? '/zh' : ''}/${source === 'tutorials/index' ? 'tutorials' : source}`);
      assert.ok(routes.includes(doc.href));
      assert.equal(repositorySourceUrl(doc.sourcePath), `${sites.github}/docs/blob/main/${doc.sourcePath}`);
      assert.equal(new Set(doc.headings.map(h => h.id)).size, doc.headings.length);
      assert.ok(doc.searchEntries.some(entry => entry.title === doc.title));
    }
    assert.equal(new Set(routes).size, routes.length);
  }
  const codeBlocks = doc => parser.parse(doc.markdown).children.filter(node => node.type === 'code').map(node => [node.lang, node.value]);
  for (const original of docs.filter(d => d.language === 'en' && d.group === 'tutorials')) {
    const translation = docs.find(d => d.href === `/zh${original.href}`);
    assert.ok(translation, original.sourcePath);
    assert.deepEqual(codeBlocks(translation), codeBlocks(original), original.slug);
  }
  assert.equal(documentRoute('docs/en/tutorials/code/README.md'), undefined);
  assert.equal(documentRoute('docs/tutorials/index.md'), '/zh/tutorials');
});
test('heading IDs handle duplicate names, Chinese, inline code and collisions', () => {
  const tree = parser.parse('# 中文\n\n## `值` 与数字\n\n## 值 与数字\n\n## 值 与数字-1\n\n## 值 与数字');
  assert.deepEqual(headingIds(tree).map(h => h.id), ['中文', '值-与数字', '值-与数字-1', '值-与数字-1-1', '值-与数字-2']);
});
test('document links preserve language, queries and fragments', () => {
  const published = sources();
  assert.deepEqual(resolveDocumentLink('../specs/contract-idl.md?q=1#events', 'docs/en/guides/contract-quickstart.md', published, root), { href: '/specs/contract-idl?q=1#events' });
  assert.deepEqual(resolveDocumentLink('../specs/contract-idl.md?q=1#事件', 'docs/guides/contract-quickstart.md', published, root), { href: '/zh/specs/contract-idl?q=1#事件' });
  assert.deepEqual(resolveDocumentLink('../../specs/contract-idl.md', 'docs/en/guides/contract-quickstart.md', published, root), { href: '/specs/contract-idl' });
  assert.deepEqual(resolveDocumentLink('../en/specs/contract-idl.md', 'docs/guides/wallet.md', published, root), { href: '/zh/specs/contract-idl' });
  assert.deepEqual(resolveDocumentLink('../tutorials/index.md', 'docs/en/guides/contract-quickstart.md', published, root), { href: '/tutorials' });
  assert.deepEqual(resolveDocumentLink('#中文', 'docs/specs/contract-idl.md', published, root), { href: '#中文' });
  assert.deepEqual(resolveDocumentLink('https://example.com/spec', 'docs/specs/contract-idl.md', published, root), { href: 'https://example.com/spec' });
  assert.deepEqual(resolveDocumentLink('javascript:alert(1)', 'docs/specs/contract-idl.md', published, root), { path: 'javascript:alert(1)' });
});
test('source files and directories use normalized GitHub URLs', () => {
  const published = sources();
  for (const [url, target, kind] of [
    ['../../../chain/Cargo.toml', 'chain/Cargo.toml', 'blob'],
    ['../../../chain/scripts/', 'chain/scripts', 'tree'],
    ['../../../NOTICE', 'NOTICE', 'blob'],
    ['../tutorials/code/', 'docs/en/tutorials/code', 'tree'],
  ]) {
    assert.deepEqual(resolveDocumentLink(url, 'docs/en/guides/quickstart.md', published, root), { href: `${sites.github}/${target.startsWith('docs/') ? 'docs' : 'bombyx'}/${kind}/main/${target}${url.endsWith('/') ? '/' : ''}` });
  }
});
test('missing links warn with source and target without failing', () => {
  const warnings = [];
  const original = console.warn;
  console.warn = message => warnings.push(message);
  try {
    assert.deepEqual(resolveDocumentLink('../specs/n1-missing-test.md', 'docs/en/guides/quickstart.md', sources(), root), { href: `${sites.github}/docs/blob/main/docs/en/specs/n1-missing-test.md` });
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /docs\/en\/guides\/quickstart\.md.*docs\/en\/specs\/n1-missing-test\.md/);
  } finally { console.warn = original; }
});
test('AST keeps GFM tables and fenced code while rewriting inline/reference links', () => {
  const tree = parser.parse('# Title\n\n| a | b |\n| - | - |\n| 1 | 2 |\n\n```bash title\nprintf test\n```\n\n[IDL](../specs/contract-idl.md) [source][src]\n\n[src]: ../../chain/Cargo.toml');
  repositoryMarkdown({ sourcePath: 'docs/guides/contract-quickstart.md', published: sources(), repoRoot: root })(tree);
  assert.equal(tree.children[0].type, 'table');
  assert.equal(tree.children[1].type, 'code');
  assert.equal(tree.children[1].lang, 'bash');
  assert.equal(tree.children[1].meta, 'title');
  assert.equal(tree.children[1].value, 'printf test');
  const paragraph = tree.children.find(n => n.type === 'paragraph');
  assert.equal(paragraph.children[0].url, '/zh/specs/contract-idl');
  assert.equal(paragraph.children[2].url, `${sites.github}/bombyx/blob/main/chain/Cargo.toml`);
});
test('each required source fails by filename when missing', () => {
  for (const missing of requiredSources) {
    const temporary = mkdtempSync(path.join(os.tmpdir(), 'bombyx-docs-test-'));
    try {
      for (const source of requiredSources.filter(s => s !== missing)) {
        const target = path.join(temporary, source);
        mkdirSync(path.dirname(target), { recursive: true });
        writeFileSync(target, '# Test\n');
      }
      assert.throws(() => readRepositoryDocuments(temporary), error => error.message.includes(missing));
    } finally { rmSync(temporary, { recursive: true, force: true }); }
  }
});
test('sidebar task order is fixed, includes every document and places new files in Protocol specifications', () => {
  const docs = readRepositoryDocuments(root);
  const enTitles = ['Get started', 'Concepts', 'Smart contracts', 'AI service', 'Mining', 'Build apps', 'API reference', 'Protocol specifications'];
  const zhTitles = ['开始', '概念', '智能合约', 'AI 服务', '挖矿', '应用开发', 'API 参考', '协议规范'];
  for (const language of ['en', 'zh']) {
    const extra = { href: `/${language}/extra`, title: 'Extra', slug: 'extra', group: 'guides', language, description: '' };
    const groups = navigationGroups([...docs, extra], language);
    assert.deepEqual(groups.map(g => g.title), language === 'en' ? enTitles : zhTitles);
    assert.deepEqual(groups[0].documents.map(d => d.slug), ['quickstart', 'public-devnet', 'node-operations', 'wallet'].filter(slug => docs.some(d => d.language === language && d.slug === slug)));
    const expected = ['contract-quickstart', ...docs.filter(d => d.language === language && d.group === 'tutorials').sort((a, b) => a.slug === 'index' ? -1 : b.slug === 'index' ? 1 : a.slug.localeCompare(b.slug)).map(d => d.slug), 'contract-idl', 'standard-contracts'];
    assert.deepEqual(groups[2].documents.map(d => d.slug), expected.filter(slug => docs.some(d => d.language === language && d.slug === slug)));
    assert.deepEqual(groups[5].documents.map(d => [d.group, d.slug]), [['guides', 'sdk']]);
    assert.deepEqual(groups.at(-2).documents.map(d => [d.group, d.slug]), ['node-rpc', 'explorer-api', 'wallet-api', 'sdk-typescript', 'sdk-python'].map(slug => ['reference', slug]));
    assert.deepEqual(groups.at(-2).documents.slice(-2).map(d => d.title), language === 'en' ? ['TypeScript SDK reference', 'Python SDK reference'] : ['TypeScript SDK 参考', 'Python SDK 参考']);
    assert.deepEqual(groups.at(-1).documents.slice(0, 3).map(d => [d.group, d.slug]), ['node-rpc', 'explorer-api', 'wallet-api'].map(slug => ['specs', slug]));
    const all = groups.flatMap(g => g.documents);
    assert.equal(new Set(all.map(d => d.href)).size, all.length);
    assert.deepEqual(new Set(all.map(d => d.href)), new Set([...docs.filter(d => d.language === language), extra].map(d => d.href)));
    assert.equal(groups.at(-1).documents.at(-1), extra);
  }
});
test('language switch uses counterpart or language home', () => {
  const docs = readRepositoryDocuments(root);
  for (const doc of docs) for (const language of ['en', 'zh']) {
    const counterpart = docs.find(d => d.language === language && d.group === doc.group && d.slug === doc.slug);
    assert.equal(languageHref(doc.href, language, docs), counterpart?.href ?? (language === 'en' ? '/' : '/zh'));
  }
  assert.equal(languageHref('/tutorials', 'zh', docs), '/zh/tutorials');
  assert.equal(languageHref('/guides/missing', 'zh', docs), '/zh');
});
test('search indexes full body outside SDK references and all headings, and filters language', () => {
  const docs = readRepositoryDocuments(root);
  for (const doc of docs) {
    assert.equal(doc.searchEntries.filter(entry => entry.href.includes('#')).length, headingIds(parser.parse(doc.markdown)).length);
    const body = doc.searchEntries[0].text;
    assert.ok(body.includes(doc.title));
    if (!sdkReferenceLanguage(doc)) assert.ok(doc.headings.every(h => body.includes(h.title)));
  }
  const entries = [
    { href: '/guides/test', title: 'Guide', context: 'Guide', text: 'Body-only sentinel', language: 'en' },
    { href: '/zh/guides/test', title: '指南', context: '指南', text: 'Body-only sentinel', language: 'zh' },
  ];
  assert.deepEqual(searchDocs('sentinel', entries, 'en').map(d => d.href), ['/guides/test']);
  assert.deepEqual(searchDocs('sentinel', entries, 'zh').map(d => d.href), ['/zh/guides/test']);
});

test('SDK contents show only shared H2 sections in both languages while every heading keeps its anchor', () => {
  const docs = readRepositoryDocuments(root);
  const english = ['Addresses', 'Transactions', 'Order authorizations', 'Contracts', 'Verification', 'Node RPC', 'Explorer', 'Wallet', 'AI batch client', 'Bytes and amounts', 'Binary codec', 'HTTP'];
  const chinese = ['地址', '交易', '订单授权', '智能合约', '交易核验', '节点 RPC', '区块浏览器', '钱包', 'AI 批处理客户端', '字节与金额', '二进制编解码', 'HTTP'];
  const sharedIds = new Map();
  for (const doc of docs) {
    if (!sdkReferenceLanguage(doc)) {
      assert.equal(contentsHeadings(doc), doc.headings);
      continue;
    }
    const sections = contentsHeadings(doc);
    const expected = doc.language === 'en' ? english : chinese;
    const helpers = doc.language === 'en' ? 'Node.js helpers' : 'Node.js 辅助函数';
    assert.deepEqual(sections.map(h => h.title), doc.slug === 'sdk-typescript' ? [...expected.slice(0, 9), helpers, ...expected.slice(9)] : expected);
    assert.ok(sections.every(h => h.depth === 2));
    const ids = sections.filter(h => h.title !== helpers).map(h => h.id);
    if (sharedIds.has(doc.language)) assert.deepEqual(ids, sharedIds.get(doc.language));
    sharedIds.set(doc.language, ids);
    const tree = parser.parse(doc.markdown);
    repositoryMarkdown({ sourcePath: doc.sourcePath, published: sources(), repoRoot: root, language: doc.language })(tree);
    const anchors = tree.children.filter(node => node.type === 'heading').map(node => node.data.hProperties.id);
    assert.deepEqual(anchors, doc.headings.map(h => h.id));
    assert.ok(doc.headings.some(h => h.depth === 3));
    assert.ok(doc.headings.some(h => h.depth === 4));
    assert.equal(doc.sourcePath, `docs/${doc.language === 'en' ? 'en/' : ''}reference/${doc.slug}.md`);
  }
  const symbols = doc => doc.headings.filter(h => h.depth > 2).map(h => h.title);
  for (const original of docs.filter(d => d.language === 'en' && sdkReferenceLanguage(d))) {
    assert.deepEqual(symbols(docs.find(d => d.href === `/zh${original.href}`)), symbols(original), original.slug);
  }
  assert.equal(docs.filter(sdkReferenceLanguage).length, 4);
  assert.equal(sdkReferenceLanguage({ group: 'guides', slug: 'sdk-typescript' }), undefined);
  assert.equal(sdkReferenceLanguage({ group: 'reference', slug: 'node-rpc' }), undefined);
});

test('SDK switcher hrefs retain locale and H2 hashes, normalize symbol anchors and prefer the section in view', () => {
  const headings = [
    { id: 'addresses', title: 'Addresses', depth: 2 },
    { id: 'parse_address', title: 'parse_address', depth: 3 },
    { id: 'parameters', title: 'Parameters', depth: 4 },
    { id: 'node-rpc', title: 'Node RPC', depth: 2 },
    { id: 'noderpc', title: 'NodeRpc', depth: 3 },
  ];
  for (const language of ['en', 'zh']) for (const sdk of ['typescript', 'python']) {
    const base = `${language === 'zh' ? '/zh' : ''}/reference/sdk-${sdk}`;
    assert.equal(sdkReferenceHref(language, sdk, headings), base);
    assert.equal(sdkReferenceHref(language, sdk, headings, '#node-rpc'), `${base}#node-rpc`);
    assert.equal(sdkReferenceHref(language, sdk, headings, '#node%2Drpc'), `${base}#node-rpc`);
    assert.equal(sdkReferenceHref(language, sdk, headings, '#parse_address'), `${base}#addresses`);
    assert.equal(sdkReferenceHref(language, sdk, headings, '#parameters'), `${base}#addresses`);
    assert.equal(sdkReferenceHref(language, sdk, headings, '#addresses', 'node-rpc'), `${base}#node-rpc`);
    assert.equal(sdkReferenceHref(language, sdk, headings, '#missing'), base);
    assert.equal(sdkReferenceHref(language, sdk, headings, '#%'), base);
    assert.equal(sdkReferenceHref(language, sdk, [], '#node-rpc'), base);
    assert.equal(sdkReferenceHref(language, sdk, headings.slice(0, 3), '#node-rpc'), base);
    assert.equal(sdkReferenceHref(language, sdk, headings, '#node-rpc', undefined, headings.slice(0, 3)), base);
    assert.equal(sdkReferenceHref(language, sdk, headings, '#noderpc', undefined, headings.filter(h => h.depth === 2)), `${base}#node-rpc`);
  }
  assert.equal(sdkSectionId(headings, '#noderpc'), 'node-rpc');
  assert.equal(sdkSectionId(headings, '#missing'), undefined);
});

test('SDK search finds every H3 symbol, labels its SDK and bounds entry text and index size', () => {
  const docs = readRepositoryDocuments(root);
  for (const language of ['en', 'zh']) {
    const index = docs.filter(d => d.language === language).flatMap(d => d.searchEntries);
    const sdkDocs = docs.filter(d => d.language === language && sdkReferenceLanguage(d));
    for (const doc of sdkDocs) {
      assert.ok(doc.searchEntries.every(entry => entry.context === `${language === 'en' ? 'API reference' : 'API 参考'} · ${doc.title}`));
      assert.ok(doc.searchEntries.every(entry => entry.text.length <= sdkSearchTextLimit));
      for (const heading of doc.headings.filter(h => h.depth === 3)) {
        assert.ok(searchDocs(heading.title, index, language).some(entry => entry.href === `${doc.href}#${heading.id}`), `${language}: ${doc.slug} ${heading.title}`);
      }
    }
    for (const [symbol, sdk] of [['NodeRpc', 'typescript'], ['authMessage', 'typescript'], ['parse_address', 'python']]) {
      assert.ok(searchDocs(symbol, index, language).some(entry => entry.title === symbol && entry.href.includes(`/reference/sdk-${sdk}#`)));
    }
    assert.ok(Buffer.byteLength(JSON.stringify(sdkDocs.flatMap(d => d.searchEntries))) < 400_000);
  }
});
test('homepage descriptions contain the first sentence after H1', () => {
  const temporary = mkdtempSync(path.join(os.tmpdir(), 'bombyx-docs-description-'));
  try {
    for (const source of requiredSources) {
      const target = path.join(temporary, source);
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, 'Before title.\n\n# Title\n\nRun `instructions!` with 0.5 BOMX. Second sentence.\n');
    }
    const docs = readRepositoryDocuments(temporary);
    assert.ok(docs.every(d => d.description === 'Run instructions! with 0.5 BOMX.'));
  } finally { rmSync(temporary, { recursive: true, force: true }); }
});
test('all legacy routes permanently redirect', async () => {
  const rules = readFileSync(new URL('../public/_redirects', import.meta.url), 'utf8').trim().split('\n').map(line => line.split(/\s+/));
  assert.deepEqual(rules.map(([source, destination, status]) => ({ source, destination, permanent: status === '301' })), Object.entries({
    '/getting-started': '/guides/quickstart', '/nodes': '/guides/node-operations', '/wallets': '/guides/wallet',
    '/explorer-api': '/specs/explorer-api', '/native-orders': '/guides/ai-service-customer', '/worker': '/guides/mining',
    '/architecture': '/', '/security': '/', '/introduction': '/',
  }).map(([source, destination]) => ({ source, destination, permanent: true })));
});

test('concept routes, navigation, descriptions and search include both languages without slug collisions', () => {
  const slugs = ['overview', 'proof-of-useful-work', 'ai-orders', 'keys-and-transactions', 'contracts', 'glossary'];
  const docs = readRepositoryDocuments(root);
  for (const language of ['en', 'zh']) {
    const collisions = ['contracts', 'overview'].map(slug => ({ href: `${language === 'zh' ? '/zh' : ''}/specs/${slug}`, title: slug, slug, group: 'specs', language, description: '' }));
    const groups = navigationGroups([...docs, ...collisions], language);
    assert.deepEqual(groups[1].documents.map(d => d.slug), slugs);
    assert.ok(groups[1].documents.every(d => d.group === 'concepts'));
    assert.ok(collisions.every(d => groups.at(-1).documents.includes(d)));
    for (const slug of slugs) {
      const href = `${language === 'zh' ? '/zh' : ''}/concepts/${slug}`;
      assert.equal(documentRoute(`docs/${language === 'en' ? 'en/' : ''}concepts/${slug}.md`), href);
      const doc = docs.find(d => d.href === href);
      assert.ok(doc?.description);
      assert.ok(doc.searchEntries.some(entry => entry.href === href && entry.language === language));
      assert.ok(documentParams(docs, language).some(p => p.slug.join('/') === `concepts/${slug}`));
    }
  }
  assert.ok(requiredSources.includes('docs/en/concepts/overview.md'));
  assert.deepEqual(resolveDocumentLink('contracts.md?q=1#accounts', 'docs/en/concepts/overview.md', sources(), root), { href: '/concepts/contracts?q=1#accounts' });
  assert.deepEqual(resolveDocumentLink('../en/concepts/contracts.md#账户', 'docs/concepts/overview.md', sources(), root), { href: '/zh/concepts/contracts#账户' });
});

test('reference routes coexist with specs and localize links in both directions', () => {
  const docs = readRepositoryDocuments(root);
  const published = sources();
  assert.ok(requiredSources.includes('docs/en/reference/node-rpc.md'));
  for (const language of ['en', 'zh']) {
    const prefix = language === 'zh' ? '/zh' : '';
    for (const slug of ['node-rpc', 'explorer-api', 'wallet-api']) {
      for (const group of ['reference', 'specs']) {
        const href = `${prefix}/${group}/${slug}`;
        assert.equal(documentRoute(`docs/${language === 'en' ? 'en/' : ''}${group}/${slug}.md`), href);
        assert.ok(docs.some(d => d.href === href && d.group === group));
        assert.ok(documentParams(docs, language).some(p => p.slug.join('/') === `${group}/${slug}`));
      }
      for (const group of ['concepts', 'reference', 'specs', 'guides']) {
        assert.deepEqual(resolveDocumentLink(`../reference/${slug}.md?q=1#parameters`, `docs/en/${group}/overview.md`, published, root, language), { href: `${prefix}/reference/${slug}?q=1#parameters` });
        assert.deepEqual(resolveDocumentLink(`../specs/${slug}.md#protocol`, `docs/en/reference/${slug}.md`, published, root, language), { href: `${prefix}/specs/${slug}#protocol` });
      }
    }
    assert.deepEqual(resolveDocumentLink('../concepts/contracts.md#accounts', 'docs/en/reference/node-rpc.md', published, root, language), { href: `${prefix}/concepts/contracts#accounts` });
  }
});

for (const [group, slug, sibling] of [['concepts', 'overview', 'contracts'], ['reference', 'node-rpc', 'explorer-api']]) test(`missing Chinese ${group} use English content until each translation exists`, () => {
  const temporary = mkdtempSync(path.join(process.cwd(), '.fallback-test-'));
  try {
    for (const source of [...requiredSources, `docs/en/${group}/${sibling}.md`, `docs/specs/${slug}.md`]) {
      const target = path.join(temporary, source);
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, `# English document\n\nDocument sentinel. More prose.\n\n### Parameters\n\n[Sibling](${sibling}.md?q=1#parameters)\n`);
    }
    for (const translated of [false, true]) {
      if (translated) {
        mkdirSync(path.join(temporary, `docs/${group}`));
        writeFileSync(path.join(temporary, `docs/${group}/${slug}.md`), '# 中文文档\n\n中文描述。后续内容。\n');
      }
      const docs = readRepositoryDocuments(temporary);
      const document = docs.find(d => d.href === `/zh/${group}/${slug}`);
      assert.equal(document.title, translated ? '中文文档' : 'English document');
      assert.equal(document.description, translated ? '中文描述。' : 'Document sentinel.');
      assert.equal(document.sourcePath, `docs/${translated ? '' : 'en/'}${group}/${slug}.md`);
      assert.equal(docs.filter(d => d.href === document.href).length, 1);
      assert.equal(document.markdown, translated ? '# 中文文档\n\n中文描述。后续内容。\n' : docs.find(d => d.href === `/${group}/${slug}`).markdown);
      const fallback = docs.find(d => d.href === `/zh/${group}/${sibling}`);
      assert.ok(documentParams(docs, 'zh').some(p => p.slug.join('/') === `${group}/${sibling}`));
      assert.ok(searchDocs('sentinel', fallback.searchEntries, 'zh').some(entry => entry.href === fallback.href));
      assert.ok(fallback.headings.some(h => h.title === 'Parameters'));
      assert.ok(fallback.searchEntries.every(entry => entry.language === 'zh' && entry.href.startsWith(fallback.href) && entry.context.startsWith(group === 'reference' ? 'API 参考 · ' : '概念 · ')));
      const published = docs.map(d => d.sourcePath);
      const tree = parser.parse(fallback.markdown);
      repositoryMarkdown({ sourcePath: fallback.sourcePath, language: 'zh', published, repoRoot: temporary })(tree);
      assert.equal(tree.children.at(-1).children[0].url, `${fallback.href}?q=1#parameters`);
      assert.deepEqual(resolveDocumentLink(`${sibling}.md`, `docs/${group}/${slug}.md`, published, temporary), { href: fallback.href });
      assert.deepEqual(resolveDocumentLink(`${slug}.md?q=1#parameters`, fallback.sourcePath, published, temporary, 'zh'), { href: `${document.href}?q=1#parameters` });
      assert.deepEqual(resolveDocumentLink(`../../${group}/${slug}.md`, fallback.sourcePath, published, temporary, 'en'), { href: `/${group}/${slug}` });
    }
  } finally { rmSync(temporary, { recursive: true, force: true }); }
});

test('search distinguishes reference and specification pages with identical titles and headings', () => {
  const temporary = mkdtempSync(path.join(process.cwd(), '.search-test-'));
  try {
    for (const source of [...requiredSources, 'docs/specs/node-rpc.md']) {
      const target = path.join(temporary, source);
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, '# Node RPC\n\nShared body.\n\n### Parameters\n\nShared parameters.\n');
    }
    const docs = readRepositoryDocuments(temporary).filter(d => d.slug === 'node-rpc');
    for (const language of ['en', 'zh']) {
      const reference = docs.find(d => d.language === language && d.group === 'reference');
      const spec = docs.find(d => d.language === language && d.group === 'specs');
      assert.equal(reference.title, spec.title);
      assert.ok(reference.searchEntries.every(entry => entry.context === `${language === 'en' ? 'API reference' : 'API 参考'} · Node RPC`));
      assert.ok(spec.searchEntries.every(entry => entry.context === `${language === 'en' ? 'Protocol specifications' : '协议规范'} · Node RPC`));
      for (const query of ['Node RPC', 'Parameters']) {
        const matches = searchDocs(query, docs.flatMap(d => d.searchEntries), language);
        assert.ok(matches.some(entry => entry.href.startsWith(reference.href)));
        assert.ok(matches.some(entry => entry.href.startsWith(spec.href)));
        assert.equal(new Set(matches.map(entry => entry.context)).size, 2);
      }
    }
  } finally { rmSync(temporary, { recursive: true, force: true }); }
});

test('English and Chinese SVG images follow the page theme with accessible titles and unique IDs', () => {
  for (const sourcePath of ['docs/en/concepts/overview.md', 'docs/concepts/overview.md']) {
    const url = sourcePath.startsWith('docs/en/') ? 'img/architecture.svg' : '../en/concepts/img/architecture.svg';
    const tree = parser.parse(`![Diagram](${url}) ![Again][diagram]\n\n[diagram]: ${url}`);
    repositoryMarkdown({ sourcePath, published: sources(), repoRoot: root })(tree);
    const images = tree.children[0].children.filter(n => n.type === 'inlineSvg');
    assert.equal(images.length, 2);
    const allIds = [];
    for (const image of images) {
      assert.equal(image.data.hName, 'span');
      const svg = image.data.hProperties['data-repository-svg'];
      assert.doesNotMatch(svg, /^<svg\b[^>]*data-theme=/);
      assert.match(svg, /:root:not\(\[data-theme="light"\]\) svg/);
      assert.doesNotMatch(svg, /@media\s*\(prefers-color-scheme/);
      assert.match(svg, /<title id="docs-svg-[^"]+-t">How the Bombyx components fit together<\/title>/);
      assert.match(svg, /fill:transparent!important/);
      assert.doesNotMatch(svg, /class="(?:bg|box|h)"|url\(#ar\)|id="(?:ar|t|d)"/);
      const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
      assert.ok(ids.every(id => id.startsWith('docs-svg-')));
      for (const ref of [...svg.matchAll(/url\(#([^)]+)\)/g)].map(m => m[1])) assert.ok(ids.includes(ref));
      for (const ref of /aria-labelledby="([^"]+)"/.exec(svg)[1].split(' ')) assert.ok(ids.includes(ref));
      allIds.push(...ids);
    }
    assert.equal(new Set(allIds).size, allIds.length);
  }
});

test('SVG paths outside docs, including traversal and symlinks, retain image behavior', () => {
  const temporary = mkdtempSync(path.join(process.cwd(), '.concepts-test-'));
  try {
    mkdirSync(path.join(temporary, 'docs/en/concepts/img'), { recursive: true });
    const outside = path.join(temporary, 'outside.svg');
    writeFileSync(outside, '<svg><title>Outside sentinel</title></svg>');
    symlinkSync(outside, path.join(temporary, 'docs/en/concepts/img/escape.svg'));
    for (const url of ['../../../outside.svg', '/outside.svg', '%2e%2e/%2e%2e/%2e%2e/outside.svg', 'img/escape.svg', 'https://example.com/outside.svg']) {
      const tree = parser.parse(`![Outside](${url})`);
      repositoryMarkdown({ sourcePath: 'docs/en/concepts/overview.md', published: [], repoRoot: temporary })(tree);
      const image = tree.children[0].children[0];
      assert.equal(image.type, 'image');
      assert.equal(image.data, undefined);
      assert.match(image.url, /^https:\/\//);
    }
  } finally { rmSync(temporary, { recursive: true, force: true }); }
});
