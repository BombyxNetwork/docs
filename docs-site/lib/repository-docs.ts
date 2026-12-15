import { existsSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import type { Root } from 'mdast';
import { sites } from './sites.ts';
import { messages, type Language } from './i18n.ts';
import type { SearchEntry } from './search.ts';
import { sdkReferenceLanguage, sdkSearchTextLimit } from './sdk-reference.ts';

export type DocGroup = 'guides' | 'concepts' | 'reference' | 'specs' | 'tutorials';
const englishFallbackGroups: DocGroup[] = ['concepts', 'reference'];
export type RepositoryLink = { href: string; title: string; group: DocGroup; slug: string; language: Language; description: string };
export type RepositoryDocument = RepositoryLink & { sourcePath: string; markdown: string; titleId: string; headings: { id: string; title: string; depth: number }[]; searchEntries: SearchEntry[] };
export const requiredSources = ['docs/en/guides/quickstart.md', 'docs/en/guides/contract-quickstart.md', 'docs/en/specs/node-rpc.md', 'docs/en/specs/explorer-api.md', 'docs/en/specs/contract-idl.md', 'docs/en/tutorials/index.md', 'docs/en/concepts/overview.md', 'docs/en/reference/node-rpc.md'];
type Node = { type: string; value?: string; url?: string; identifier?: string; depth?: number; alt?: string; children?: Node[]; data?: { hName?: string; hProperties?: Record<string, unknown> } };
const processor = unified().use(remarkParse).use(remarkGfm);
export function textOf(node: Node): string { return node.value ?? node.alt ?? node.children?.map(textOf).join('') ?? ''; }
function plainText(node: Node): string { return ['definition', 'html'].includes(node.type) ? '' : ['heading', 'paragraph', 'tableCell'].includes(node.type) ? textOf(node) : node.children?.map(plainText).join(' ') ?? textOf(node); }

const boilerplate = /^(Devnet only\.|The commands on this page|Related:|\u72b6\u6001\uff1a|\u76f8\u5173(\u89c4\u8303)?\uff1a)/;

function firstSentence(node: Node): string {
  function prose(part: Node): string {
    if (part.type === 'inlineCode') return textOf(part).replace(/[.!?\u3002\uff01\uff1f]/g, '_');
    return part.value ?? part.alt ?? part.children?.map(prose).join('') ?? '';
  }
  const end = prose(node).match(/^[\s\S]*?(?:[\u3002\uff01\uff1f]|[.!?](?=\s|$)|$)/)?.[0].length;
  return textOf(node).slice(0, end);
}

export function headingIds(tree: Root) {
  const seen = new Set<string>();
  const headings: { id: string; title: string; depth: number }[] = [];
  function walk(node: Node) {
    if (node.type === 'heading') {
      const title = textOf(node);
      const base = title.toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, '').trim().replace(/\s+/g, '-') || 'section';
      let id = base, suffix = 1;
      while (seen.has(id)) id = `${base}-${suffix++}`;
      seen.add(id);
      node.data = { ...node.data, hProperties: { ...node.data?.hProperties, id } };
      headings.push({ id, title, depth: node.depth ?? 2 });
    }
    node.children?.forEach(walk);
  }
  walk(tree as Node);
  return headings;
}

export function documentRoute(source: string): string | undefined {
  const match = /^docs\/(en\/)?(guides|concepts|reference|specs|tutorials)\/([^/]+)\.md$/.exec(source);
  if (!match) return;
  return `${match[1] ? '' : '/zh'}/${match[2]}${match[2] === 'tutorials' && match[3] === 'index' ? '' : `/${match[3]}`}`;
}
export function repositorySourceUrl(target: string, directory = false) {
  const repo = target.startsWith('docs/') ? 'docs' : 'bombyx';
  return `${sites.github.replace(/\/$/, '')}/${repo}/${directory ? 'tree' : 'blob'}/main/${target.split('/').map(encodeURIComponent).join('/')}`;
}
const warned = new Set<string>();
export function resolveDocumentLink(url: string, sourcePath: string, published: readonly string[], repoRoot = path.resolve(process.cwd(), '..'), language: Language = sourcePath.startsWith('docs/en/') ? 'en' : 'zh'): { href: string } | { path: string } {
  if (/^(https?:|mailto:)/i.test(url) || url.startsWith('#') || url.startsWith('//')) return { href: url };
  if (/^[a-z][a-z\d+.-]*:/i.test(url)) return { path: url };
  const suffixAt = url.search(/[?#]/);
  const pathname = suffixAt < 0 ? url : url.slice(0, suffixAt);
  const suffix = suffixAt < 0 ? '' : url.slice(suffixAt);
  let decoded: string;
  try { decoded = decodeURIComponent(pathname); } catch { return { path: url }; }
  const target = path.posix.normalize(decoded.startsWith('/') ? decoded.slice(1) : path.posix.join(path.posix.dirname(sourcePath), decoded));
  if (target === '..' || target.startsWith('..')) return { path: url };
  const route = documentRoute(target);
  if (route) {
    const localized = language === 'en' ? target.replace(/^docs\/(?!en\/)/, 'docs/en/') : target.replace(/^docs\/en\//, 'docs/');
    if (published.includes(localized)) return { href: documentRoute(localized)! + suffix };
    if (englishFallbackGroups.some(group => localized.startsWith(`docs/${group}/`)) && published.includes(localized.replace(/^docs\//, 'docs/en/'))) return { href: documentRoute(localized)! + suffix };
    if (published.includes(target)) return { href: route + suffix };
  }
  let directory = target.endsWith('/');
  try { directory = statSync(path.join(repoRoot, target)).isDirectory(); }
  catch {
    const warning = `[docs-link] ${sourcePath}: ${url} -> ${target} (target does not exist)`;
    if (!warned.has(warning)) { warned.add(warning); console.warn(warning); }
  }
  return { href: repositorySourceUrl(target, directory) + suffix };
}

function inlineRepositorySvg(url: string, sourcePath: string, prefix: string, repoRoot = path.resolve(process.cwd(), '..')): string | undefined {
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(url)) return;
  let pathname: string;
  try { pathname = decodeURIComponent(url.split(/[?#]/)[0]); } catch { return; }
  if (!pathname.endsWith('.svg')) return;
  const target = path.resolve(repoRoot, pathname.startsWith('/') ? pathname.slice(1) : path.posix.join(path.posix.dirname(sourcePath), pathname));
  const docsRoot = path.resolve(repoRoot, 'docs');
  if (!target.startsWith(`${docsRoot}${path.sep}`) || !existsSync(target)) return;
  if (!realpathSync(target).startsWith(`${realpathSync(docsRoot)}${path.sep}`) || !statSync(target).isFile()) return;
  let svg = readFileSync(target, 'utf8');
  const ids = new Map([...svg.matchAll(/\bid\s*=\s*(["'])(.*?)\1/g)].map(match => [match[2], `${prefix}-${match[2]}`]));
  const classes = new Map([...svg.matchAll(/\bclass\s*=\s*(["'])(.*?)\1/g)].flatMap(match => match[2].split(/\s+/).map(name => [name, `${prefix}-${name}`] as const)));
  svg = svg.replace(/\bid\s*=\s*(["'])(.*?)\1/g, (_, quote, id) => `id=${quote}${ids.get(id)}${quote}`)
    .replace(/url\(\s*(["']?)#([^\s)"']+)\1\s*\)/g, (_, quote, id) => `url(${quote}#${ids.get(id) ?? id}${quote})`)
    .replace(/\baria-labelledby\s*=\s*(["'])(.*?)\1/g, (_, quote, names) => `aria-labelledby=${quote}${names.split(/\s+/).map((id: string) => ids.get(id) ?? id).join(' ')}${quote}`)
    .replace(/\b((?:xlink:)?href)\s*=\s*(["'])#(.*?)\2/g, (_, name, quote, id) => `${name}=${quote}#${ids.get(id) ?? id}${quote}`)
    .replace(/\bclass\s*=\s*(["'])(.*?)\1/g, (_, quote, names) => `class=${quote}${names.split(/\s+/).map((name: string) => classes.get(name)).join(' ')}${quote}`)
    .replace(/<style\b([^>]*)>([\s\S]*?)<\/style>/g, (_, attributes, css) => `<style${attributes}>${css.replace(/@media\s*\(prefers-color-scheme:\s*dark\)\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g, '').replace(/svg\[data-theme="dark"\]/g, ':root:not([data-theme="light"]) svg').replace(/\.([a-zA-Z_][\w-]*)/g, (selector: string, name: string) => classes.has(name) ? `.${classes.get(name)}` : selector)}</style>`)
    .replace(/<svg\b([^>]*)>/, (_, attributes) => `<svg${attributes.replace(/\sdata-theme\s*=\s*(["']).*?\1/g, '')}>`);
  if (classes.has('bg')) svg = svg.replace('</svg>', `<style>.${classes.get('bg')}{fill:transparent!important}</style></svg>`);
  return svg;
}

export function repositoryMarkdown(options: { sourcePath: string; published: string[]; repoRoot?: string; language?: Language }) {
  return (tree: Root) => {
    let imageIndex = 0;
    const imagePrefix = `docs-svg-${createHash('sha256').update(options.sourcePath).digest('hex').slice(0, 12)}`;
    headingIds(tree);
    const titleIndex = tree.children.findIndex(node => node.type === 'heading' && node.depth === 1);
    if (titleIndex >= 0) tree.children.splice(titleIndex, 1);
    const definitions = new Map<string, string>();
    function collect(node: Node) { if (node.type === 'definition' && node.identifier && node.url) definitions.set(node.identifier, node.url); node.children?.forEach(collect); }
    collect(tree as Node);
    function walk(node: Node) {
      node.children = node.children?.map(child => {
        const url = child.type === 'link' || child.type === 'image' ? child.url : child.type === 'linkReference' || child.type === 'imageReference' ? definitions.get(child.identifier ?? '') : undefined;
        if (url !== undefined) {
          if (child.type === 'image' || child.type === 'imageReference') {
            const svg = inlineRepositorySvg(url, options.sourcePath, `${imagePrefix}-${imageIndex++}`, options.repoRoot);
            if (svg) return { type: 'inlineSvg', data: { hName: 'span', hProperties: { 'data-repository-svg': svg } }, children: [] };
          }
          const resolved = resolveDocumentLink(url, options.sourcePath, options.published, options.repoRoot, options.language);
          if ('path' in resolved) return { type: 'inlineCode', value: resolved.path };
          if (child.type === 'linkReference') child = { type: 'link', url: resolved.href, children: child.children };
          else if (child.type === 'imageReference') child = { type: 'image', url: resolved.href, alt: child.alt };
          else child.url = resolved.href;
        }
        walk(child);
        return child;
      });
    }
    walk(tree as Node);
  };
}

const cache = new Map<string, RepositoryDocument[]>();
export function readRepositoryDocuments(repoRoot = path.resolve(process.cwd(), '..')): RepositoryDocument[] {
  if (process.env.NODE_ENV !== 'production') return parseRepositoryDocuments(repoRoot);
  let documents = cache.get(repoRoot);
  if (!documents) cache.set(repoRoot, documents = parseRepositoryDocuments(repoRoot));
  return documents;
}

function parseRepositoryDocuments(repoRoot: string): RepositoryDocument[] {
  const documents: RepositoryDocument[] = [];
  for (const language of ['en', 'zh'] as const) {
    for (const group of ['guides', 'concepts', 'reference', 'specs', 'tutorials'] as const) {
      const directory = `docs/${language === 'en' ? 'en/' : ''}${group}`;
      if (!existsSync(path.join(repoRoot, directory))) continue;
      for (const entry of readdirSync(path.join(repoRoot, directory), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
        if (!entry.isFile() || !entry.name.endsWith('.md')) continue;
        const sourcePath = `${directory}/${entry.name}`;
        const markdown = readFileSync(path.join(repoRoot, sourcePath), 'utf8');
        const tree = processor.parse(markdown);
        const headings = headingIds(tree);
        const slug = path.posix.basename(sourcePath, '.md');
        const title = headings.find(h => h.depth === 1)?.title ?? slug;
        const titleIndex = tree.children.findIndex(node => node.type === 'heading' && node.depth === 1);
        const paragraph = tree.children.slice(titleIndex + 1).find(node => node.type === 'paragraph' && !boilerplate.test(textOf(node as Node)));
        const description = paragraph ? firstSentence(paragraph as Node) : '';
        const href = documentRoute(sourcePath)!;
        const context = `${messages[language][group]} · ${title}`;
        const searchEntries: SearchEntry[] = [{ href, title, context, text: `${title} ${plainText(tree as Node)}`, language }];
        let section: SearchEntry | undefined;
        for (const node of tree.children) {
          if (node.type === 'heading') {
            section = { href: `${href}#${(node.data?.hProperties as {id?: string})?.id}`, title: textOf(node as Node), context, text: '', language };
            searchEntries.push(section);
          } else if (section) section.text += `${plainText(node as Node)} `;
        }
        if (sdkReferenceLanguage({ group, slug })) for (const entry of searchEntries) entry.text = entry.text.slice(0, sdkSearchTextLimit);
        documents.push({ sourcePath, markdown, titleId: headings.find(h => h.depth === 1)?.id ?? 'document-title', language, group, slug, href, title, description, headings: headings.filter(h => h.depth > 1), searchEntries });
      }
    }
  }
  for (const document of documents.filter(d => d.language === 'en' && englishFallbackGroups.includes(d.group))) {
    if (documents.some(d => d.language === 'zh' && d.group === document.group && d.slug === document.slug)) continue;
    documents.push({ ...document, language: 'zh', href: `/zh${document.href}`, searchEntries: document.searchEntries.map(entry => ({ ...entry, language: 'zh', href: `/zh${entry.href}`, context: `${messages.zh[document.group]} · ${document.title}` })) });
  }
  const missing = requiredSources.filter(source => !documents.some(document => document.sourcePath === source));
  if (missing.length) throw new Error(`Required documentation sources are missing: ${missing.join(', ')}`);
  return documents;
}

export function documentParams(documents: RepositoryDocument[], language: Language) {
  return [{ slug: [] as string[] }, ...documents.filter(d => d.language === language).map(d => ({ slug: d.href.replace(/^\/zh\//, '/').slice(1).split('/') }))];
}
