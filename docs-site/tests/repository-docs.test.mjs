import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, symlinkSync, writeFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import { codeTitle, documentParams, documentRoute, headingIds, readRepositoryDocuments, repositoryMarkdown, repositorySourceUrl, resolveDocumentLink } from '../kit/lib/repository-docs.ts';
import { navigationGroups } from '../kit/lib/navigation.ts';
import { catalog, localized, pages, validateCatalog } from '../kit/lib/catalog.ts';
import { developerRedirectRules, redirectRules } from '../kit/lib/redirects.ts';
import { crossSearch, searchDocs } from '../kit/lib/search.ts';
import { contentsHeadings, sdkReferenceHref, sdkReferenceLanguage, sdkSearchTextLimit, sdkSectionId } from '../kit/lib/sdk-reference.ts';
import { sites } from '../kit/lib/sites.ts';
const parser = unified().use(remarkParse).use(remarkGfm);
const root = path.resolve('..');
const requiredSources = pages.flatMap(p => ['docs/en/' + p.source, 'docs/' + p.source]);
const allDocs = ['docs', 'developers'].flatMap(site => readRepositoryDocuments(root, site));
function sources() {
  return ['docs/en/developers', 'docs/developers', 'docs/en/guides', 'docs/en/specs', 'docs/en/tutorials', 'docs/en/concepts', 'docs/en/reference', 'docs/reference', 'docs/guides', 'docs/specs', 'docs/concepts', 'docs/tutorials'].flatMap(directory => existsSync(path.join(root, directory)) ? readdirSync(path.join(root, directory), { withFileTypes: true }).filter(entry => entry.isFile() && entry.name.endsWith('.md')).map(entry => `${directory}/${entry.name}`) : []);
}

test('every Markdown file has a language-specific static route, without tutorial code', () => {
  const docs = allDocs;
  assert.deepEqual(new Set(docs.map(d => d.sourcePath)), new Set(sources()));
  assert.ok(requiredSources.every(source => sources().includes(source)));
  for (const language of ['en', 'zh']) {
    const params = documentParams(docs, language);
    const routes = params.map(({ slug }) => `${language === 'zh' ? '/zh' : ''}${slug.length ? `/${slug.join('/')}` : language === 'en' ? '/' : ''}`);
    for (const doc of docs.filter(d => d.language === language)) {
      const source = doc.sourcePath.replace(/^docs\/(en\/)?/, '').replace(/\.md$/, '');
      assert.equal(doc.href, localized(pages.find(p => p.source === source + '.md').route, language));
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
  assert.equal(documentRoute('docs/en/tutorials/code/01-token/reel.toml'), undefined);
  assert.equal(documentRoute('docs/tutorials/index.md'), '/zh/tutorials');
});
test('tutorials use standalone Reel projects and the published SDK', () => {
  const code = path.join(root, 'docs/en/tutorials/code');
  for (const project of ['01-token', '04-cross-program-calls', '05-multisig-vault']) {
    const dir = path.join(code, project);
    const manifest = readFileSync(path.join(dir, 'Cargo.toml'), 'utf8');
    for (const crate of ['bombyx-contract', 'bombyx-contract-test']) {
      assert.ok(manifest.includes(crate + ' = { version = "0.5.0" }'), project);
    }
    const name = manifest.match(/^name = "([^"]+)"/m)[1];
    assert.ok(readFileSync(path.join(dir, 'reel.toml'), 'utf8').includes('name = "' + name + '"'));
    assert.ok(existsSync(path.join(dir, 'src/lib.rs')));
  }
  assert.ok(existsSync(path.join(code, '02-testing/tests/sandbox.rs')));
  const client = readFileSync(path.join(code, '03-events-and-clients/read.ts'), 'utf8');
  assert.match(client, /from "@bombyx\/sdk"/);
  assert.match(client, /from "@bombyx\/sdk\/node"/);
});
test('heading IDs handle duplicate names, Chinese, inline code and collisions', () => {
  const tree = parser.parse('# 中文\n\n## `值` 与数字\n\n## 值 与数字\n\n## 值 与数字-1\n\n## 值 与数字');
  assert.deepEqual(headingIds(tree).map(h => h.id), ['中文', '值-与数字', '值-与数字-1', '值-与数字-1-1', '值-与数字-2']);
});
test('document links preserve language, queries and fragments', () => {
  assert.deepEqual(resolveDocumentLink('../specs/contract-idl.md?q=1#events', 'docs/en/guides/contract-quickstart.md', root), { href: '/specs/contract-idl?q=1#events' });
  assert.deepEqual(resolveDocumentLink('../specs/contract-idl.md?q=1#事件', 'docs/guides/contract-quickstart.md', root), { href: '/zh/specs/contract-idl?q=1#事件' });
  assert.deepEqual(resolveDocumentLink('../../specs/contract-idl.md', 'docs/en/guides/contract-quickstart.md', root), { href: '/specs/contract-idl' });
  assert.deepEqual(resolveDocumentLink('../en/specs/contract-idl.md', 'docs/guides/wallet.md', root), { href: sites.developers + '/zh/specs/contract-idl' });
  assert.deepEqual(resolveDocumentLink('../tutorials/index.md', 'docs/en/guides/contract-quickstart.md', root), { href: '/tutorials' });
  assert.deepEqual(resolveDocumentLink('#中文', 'docs/specs/contract-idl.md', root), { href: '#中文' });
  assert.deepEqual(resolveDocumentLink('https://example.com/spec', 'docs/specs/contract-idl.md', root), { href: 'https://example.com/spec' });
  assert.deepEqual(resolveDocumentLink('javascript:alert(1)', 'docs/specs/contract-idl.md', root), { path: 'javascript:alert(1)' });
});
test('source files and directories use normalized GitHub URLs', () => {
  for (const [url, target, kind] of [
    ['../../../chain/Cargo.toml', 'chain/Cargo.toml', 'blob'],
    ['../../../chain/scripts/', 'chain/scripts', 'tree'],
    ['../../../NOTICE', 'NOTICE', 'blob'],
    ['../tutorials/code/', 'docs/en/tutorials/code', 'tree'],
  ]) {
    assert.deepEqual(resolveDocumentLink(url, 'docs/en/guides/quickstart.md', root), { href: `${sites.github}/${target.startsWith('docs/') ? 'docs' : 'bombyx'}/${kind}/main/${target}${url.endsWith('/') ? '/' : ''}` });
  }
});
test('missing links warn with source and target without failing', () => {
  const warnings = [];
  const original = console.warn;
  console.warn = message => warnings.push(message);
  try {
    assert.deepEqual(resolveDocumentLink('../specs/n1-missing-test.md', 'docs/en/guides/quickstart.md', root), { href: `${sites.github}/docs/blob/main/docs/en/specs/n1-missing-test.md` });
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /docs\/en\/guides\/quickstart\.md.*docs\/en\/specs\/n1-missing-test\.md/);
  } finally { console.warn = original; }
});
test('AST keeps GFM tables and fenced code while rewriting inline/reference links', () => {
  const tree = parser.parse('# Title\n\n| a | b |\n| - | - |\n| 1 | 2 |\n\n```bash title\nprintf test\n```\n\n[IDL](../specs/contract-idl.md) [source][src]\n\n[src]: ../../chain/Cargo.toml');
  repositoryMarkdown({ sourcePath: 'docs/guides/contract-quickstart.md', repoRoot: root })(tree);
  assert.equal(tree.children[0].type, 'table');
  assert.equal(tree.children[1].type, 'code');
  assert.equal(tree.children[1].lang, 'bash');
  assert.equal(tree.children[1].meta, 'title');
  assert.equal(tree.children[1].value, 'printf test');
  const paragraph = tree.children.find(n => n.type === 'paragraph');
  assert.equal(paragraph.children[0].url, '/zh/specs/contract-idl');
  assert.equal(paragraph.children[2].url, `${sites.github}/bombyx/blob/main/chain/Cargo.toml`);
});
function fixture(t, markdown = '# Test') {
  const temporary = mkdtempSync(path.join(os.tmpdir(), 'bombyx-docs-test-'));
  t.after(() => rmSync(temporary, { recursive: true, force: true }));
  for (const source of requiredSources) {
    const target = path.join(temporary, source);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, markdown);
  }
  return temporary;
}

test('each required source fails by filename when missing, except SDK translations', t => {
  const temp = fixture(t);
  for (const missing of requiredSources) {
    rmSync(path.join(temp, missing));
    if (missing.startsWith('docs/reference/sdk-')) {
      const docs = readRepositoryDocuments(temp, 'developers');
      const fallback = docs.find(doc => doc.href === documentRoute(missing));
      assert.equal(fallback.language, 'zh');
      assert.equal(fallback.sourcePath, missing.replace('docs/', 'docs/en/'));
      assert.ok(fallback.searchEntries.every(entry => entry.href.startsWith(fallback.href)));
    } else assert.throws(() => validateCatalog(temp), error => error.message.includes(missing));
    writeFileSync(path.join(temp, missing), '# Test');
  }
});

test('unregistered, repeated, conflicting and incorrect legacy entries are rejected', t => {
  const temp = fixture(t);
  for (const mutate of [
    data => data.docs[0].pages.pop(),
    data => data.docs[0].pages.push(data.docs[0].pages[0]),
    data => data.developers[0].pages[0].route = '/quickstart',
    data => data.developers[0].pages[1].oldRoute = '/guides/wallet',
    data => data.developers[0].pages[1].oldRoute = '/guides/mistake',
    data => data.developerRedirects['/quickstart'] = '/installation',
    data => data.developerRedirects['/gone'] = '/missing',
    data => data.developerRedirects['/zh/gone'] = '/installation',
    data => data.developerRedirects['bad'] = '/installation',
  ]) {
    const changed = structuredClone(catalog);
    mutate(changed);
    assert.throws(() => validateCatalog(temp, changed), /pages.json/);
  }
  writeFileSync(path.join(temp, 'docs/en/concepts/unregistered.md'), '# Test');
  assert.throws(() => validateCatalog(temp), /unregistered.md/);
});

test('sidebar order and language pairs follow page ownership', () => {
  for (const site of ['docs', 'developers']) for (const language of ['en', 'zh']) {
    const docs = readRepositoryDocuments(root, site);
    const groups = navigationGroups(docs, language, site);
    assert.deepEqual(groups.map(g => g.title), catalog[site].map(g => g[language]));
    const all = groups.flatMap(g => g.documents);
    assert.equal(all.length, site === 'docs' ? 19 : 47);
    assert.equal(new Set(all.map(d => d.href)).size, all.length);
    assert.deepEqual(all, docs.filter(d => d.language === language));
    for (const doc of all) assert.ok(docs.some(d => d.language !== language && d.slug === doc.slug && d.group === doc.group));
    if (site === 'docs') assert.deepEqual(groups[0].documents.map(d => d.slug), ['quickstart', 'install', 'public-devnet']);
    else assert.deepEqual(groups.find(g => g.documents[0].group === 'tutorials').documents.map(d => d.slug), ['index', ...all.filter(d => d.group === 'tutorials' && d.slug !== 'index').map(d => d.slug).sort()]);
  }
});

test('cross-site queries round trip as text', () => {
  const term = '<script>"中文 & # + ?';
  for (const lang of ['en', 'zh']) for (const origin of [sites.docs, sites.developers]) {
    const url = new URL(crossSearch(origin, lang, term));
    assert.equal(url.pathname, localized('/', lang));
    assert.equal(url.searchParams.get('q'), term);
    assert.equal(url.searchParams.size, 1);
    assert.ok(!url.href.includes('<script>'));
  }
});
test('search indexes full body outside SDK references and all headings, and filters language', () => {
  const docs = allDocs;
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
  const docs = allDocs;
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
    const signing = doc.language === 'en' ? 'Signing' : '签名';
    assert.deepEqual(sections.map(h => h.title), doc.slug === 'sdk-typescript' ? [...expected.slice(0, 9), signing, helpers, ...expected.slice(9)] : expected);
    assert.ok(sections.every(h => h.depth === 2));
    const ids = sections.filter(h => h.title !== helpers && h.title !== signing).map(h => h.id);
    if (sharedIds.has(doc.language)) assert.deepEqual(ids, sharedIds.get(doc.language));
    sharedIds.set(doc.language, ids);
    const tree = parser.parse(doc.markdown);
    repositoryMarkdown({ sourcePath: doc.sourcePath, repoRoot: root, language: doc.language })(tree);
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
    assert.equal(sdkReferenceHref(base, headings), base);
    assert.equal(sdkReferenceHref(base, headings, '#node-rpc'), `${base}#node-rpc`);
    assert.equal(sdkReferenceHref(base, headings, '#node%2Drpc'), `${base}#node-rpc`);
    assert.equal(sdkReferenceHref(base, headings, '#parse_address'), `${base}#addresses`);
    assert.equal(sdkReferenceHref(base, headings, '#parameters'), `${base}#addresses`);
    assert.equal(sdkReferenceHref(base, headings, '#addresses', 'node-rpc'), `${base}#node-rpc`);
    assert.equal(sdkReferenceHref(base, headings, '#missing'), base);
    assert.equal(sdkReferenceHref(base, headings, '#%'), base);
    assert.equal(sdkReferenceHref(base, [], '#node-rpc'), base);
    assert.equal(sdkReferenceHref(base, headings.slice(0, 3), '#node-rpc'), base);
    assert.equal(sdkReferenceHref(base, headings, '#node-rpc', undefined, headings.slice(0, 3)), base);
    assert.equal(sdkReferenceHref(base, headings, '#noderpc', undefined, headings.filter(h => h.depth === 2)), `${base}#node-rpc`);
  }
  assert.equal(sdkSectionId(headings, '#noderpc'), 'node-rpc');
  assert.equal(sdkSectionId(headings, '#missing'), undefined);
});

test('SDK search finds every H3 symbol, labels its SDK and bounds entry text and index size', () => {
  const docs = allDocs;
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
  const parse = text => text.trim().split('\n').map(line => line.split(/\s+/));
  const rules = parse(redirectRules());
  const targets = new Map(rules.map(([from, to, status]) => {
    assert.equal(status, '301');
    return [from, to];
  }));
  assert.equal(targets.size, rules.length);
  const removed = Object.values(catalog.redirects).filter(to => to in catalog.developerRedirects).length;
  assert.equal(rules.length, Object.keys(catalog.redirects).length + removed + 2 * pages.filter(p => p.oldRoute).length);
  for (const [from, to] of Object.entries(catalog.redirects)) {
    if (to in catalog.developerRedirects) for (const lang of ['en', 'zh']) {
      assert.equal(targets.get(localized(from, lang)), sites.developers + localized(catalog.developerRedirects[to], lang));
    } else assert.equal(targets.get(from), from === '/explorer-api' ? sites.developers + '/specs/explorer-api' : to);
  }
  for (const page of pages.filter(p => p.oldRoute)) for (const lang of ['en', 'zh']) {
    const dest = localized(page.route, lang);
    assert.equal(targets.get(localized(page.oldRoute, lang)), sites.developers + dest);
    assert.ok(allDocs.some(d => d.href === dest));
  }
  const data = structuredClone(catalog);
  data.redirects['/guides/sdk'] = '/sdks';
  data.developerRedirects['/sdks'] = '/typescript';
  const removedPage = new Map(parse(redirectRules(sites.developers, data)).map(([from, to]) => [from, to]));
  assert.equal(removedPage.get('/guides/sdk'), sites.developers + '/typescript');
  assert.equal(removedPage.get('/zh/guides/sdk'), sites.developers + '/zh/typescript');
});

test('developer redirects cover both languages and land on current pages', () => {
  const rules = developerRedirectRules().trim().split('\n').map(line => line.split(/\s+/));
  const routes = new Set(catalog.developers.flatMap(g => g.pages.map(p => p.route)));
  assert.equal(rules.length, 2 * Object.keys(catalog.developerRedirects).length);
  for (const [from, to] of Object.entries(catalog.developerRedirects)) {
    assert.ok(routes.has(to) && !routes.has(from));
    for (const lang of ['en', 'zh']) assert.ok(rules.some(rule => rule.join(' ') === `${localized(from, lang)} ${localized(to, lang)} 301`));
  }
});

test('code fence titles come from the info string', () => {
  assert.equal(codeTitle('title="src/lib.rs"'), 'src/lib.rs');
  assert.equal(codeTitle("{1} title='a b.ts' showLineNumbers"), 'a b.ts');
  assert.equal(codeTitle('title=Cargo.toml'), 'Cargo.toml');
  for (const meta of [undefined, null, '', 'title', 'subtitle="x"', 'title=""']) assert.equal(codeTitle(meta), undefined);
});

test('concept links, descriptions and search distinguish the site for each language', () => {
  for (const doc of allDocs.filter(d => d.group === 'concepts')) {
    assert.equal(documentRoute(doc.sourcePath), doc.href);
    assert.ok(doc.description);
    assert.ok(doc.searchEntries.some(entry => entry.href === doc.href && entry.language === doc.language));
  }
  assert.deepEqual(resolveDocumentLink('contracts.md?q=1#accounts', 'docs/en/concepts/overview.md', root), { href: sites.developers + '/contracts?q=1#accounts' });
  assert.deepEqual(resolveDocumentLink('../en/concepts/contracts.md#账户', 'docs/concepts/overview.md', root), { href: sites.developers + '/zh/contracts#账户' });
  assert.deepEqual(resolveDocumentLink('../guides/wallet.md?demo#钱包', 'docs/developers/installation.md', root), { href: sites.docs + '/zh/guides/wallet?demo#钱包' });
});

test('reference routes coexist with specs and localize links in both directions', () => {
  const docs = allDocs;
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
      for (const group of ['reference', 'specs']) {
        assert.deepEqual(resolveDocumentLink(`../reference/${slug}.md?q=1#parameters`, `docs/en/${group}/node-rpc.md`, root, language), { href: `${prefix}/reference/${slug}?q=1#parameters` });
        assert.deepEqual(resolveDocumentLink(`../specs/${slug}.md#protocol`, `docs/en/reference/${slug}.md`, root, language), { href: `${prefix}/specs/${slug}#protocol` });
      }
    }
    assert.deepEqual(resolveDocumentLink('../concepts/contracts.md#accounts', 'docs/en/reference/node-rpc.md', root, language), { href: `${prefix}/contracts#accounts` });
  }
});

test('search distinguishes reference and specification pages with identical titles and headings', () => {
  const temporary = mkdtempSync(path.join(process.cwd(), '.search-test-'));
  try {
    for (const source of requiredSources) {
      const target = path.join(temporary, source);
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, '# Node RPC\n\nShared body.\n\n### Parameters\n\nShared parameters.\n');
    }
    const docs = readRepositoryDocuments(temporary, 'developers').filter(d => d.slug === 'node-rpc');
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
    repositoryMarkdown({ sourcePath, repoRoot: root })(tree);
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
      repositoryMarkdown({ sourcePath: 'docs/en/concepts/overview.md', repoRoot: temporary })(tree);
      const image = tree.children[0].children[0];
      assert.equal(image.type, 'image');
      assert.equal(image.data, undefined);
      assert.match(image.url, /^https:\/\//);
    }
  } finally { rmSync(temporary, { recursive: true, force: true }); }
});
