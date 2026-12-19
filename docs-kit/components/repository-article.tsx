import { bySource, localized } from '../lib/catalog';
import { currentSite, sites, otherSite } from '../lib/sites';
import Link from 'next/link';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Children, isValidElement, type ComponentProps, type ReactNode } from 'react';
import { codeTitle, repositoryMarkdown, repositorySourceUrl, type RepositoryDocument } from '../lib/repository-docs';
import { messages, type Language } from '../lib/i18n';
import { CodeBlock, SdkCodeBlock } from '../code-block';
import { ReadingTools, TableOfContents } from './reading-tools';
import { contentsHeadings, sdkReferenceLanguage } from '../lib/sdk-reference';
import { SdkSwitcher } from './sdk-switcher';

function Pre({ children, language, sdk, title }: { children?: ReactNode; language: Language; sdk: boolean; title?: string }) {
  const child = Children.toArray(children)[0];
  if (isValidElement<ComponentProps<'code'>>(child)) {
    const text = String(child.props.children ?? '').replace(/\n$/, '');
    const label = /language-([^\s]+)/.exec(child.props.className ?? '')?.[1] ?? 'text';
    const labels: Record<string, string> = { bash: 'Terminal', sh: 'Terminal', ts: 'TypeScript', typescript: 'TypeScript', py: 'Python', python: 'Python', rust: 'Rust', json: 'JSON', toml: 'TOML' };
    const sample = { code: text, language: labels[label] || label, title };
    return sdk ? <SdkCodeBlock sample={sample} locale={language} /> : <CodeBlock samples={[sample]} locale={language} />;
  }
  return <pre>{children}</pre>;
}
const heading = (tag: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6') => function Heading({ id, children }: ComponentProps<'h2'>) {
  const Tag = tag;
  return <Tag id={id}><a href={`#${id}`}>{children}<span className="heading-hash" aria-hidden="true">#</span></a></Tag>;
};
export function RepositoryArticle({ document, sdkCounterpartSections, footer }: { document: RepositoryDocument; sdkCounterpartSections: RepositoryDocument['headings']; footer?: ReactNode }) {
  const language = document.language;
  const t = messages[language];
  const sdk = sdkReferenceLanguage(document);
  const sections = contentsHeadings(document);
  return <div className="reading"><article className="article repository-article" lang={language === "zh" ? "zh-CN" : "en"}>
    <div className="crumb"><Link href={language === "en" ? "/" : "/zh"}>{currentSite === 'docs' ? t.docs : t.developers}</Link><span>/</span><span>{t[document.group]}</span></div>
    <div className="article-header"><h1 id={document.titleId}>{document.title}</h1>{sdk && <SdkSwitcher key={document.href} current={sdk} routes={{
        typescript: localized(bySource.get('reference/sdk-typescript.md')!.route, language),
        python: localized(bySource.get('reference/sdk-python.md')!.route, language),
      }} headings={document.headings} counterpartSections={sdkCounterpartSections} />}<ReadingTools language={language} text={document.markdown} source={repositorySourceUrl(document.sourcePath)} /></div>
    <details className="mobile-contents"><summary>{t.contents}</summary><TableOfContents language={language} sections={sections}/></details>
    <div className="repository-content"><Markdown remarkPlugins={[remarkGfm, [repositoryMarkdown, { sourcePath: document.sourcePath, language }]]} components={{
      span: ({ node, children }) => typeof node?.properties['data-repository-svg'] === 'string' ? <span className="repository-svg" dangerouslySetInnerHTML={{ __html: node.properties['data-repository-svg'] }} /> : <span>{children}</span>,
      pre: ({ node, children }) => <Pre language={language} sdk={!!sdk} title={codeTitle((node?.children[0]?.data as { meta?: unknown } | undefined)?.meta)}>{children}</Pre>,
      h1: heading('h1'), h2: heading('h2'), h3: heading('h3'), h4: heading('h4'), h5: heading('h5'), h6: heading('h6'),
      table: ({ children }) => <div className="table-wrap" tabIndex={0} aria-label={t.table}><table>{children}</table></div>,
      a: ({ href, children }) => href?.startsWith('/') ? <Link href={href}>{children}</Link> : href?.startsWith(sites[otherSite] + '/') ?
        <a href={href}>{children}<span className="cross-site" aria-hidden="true"> ↗</span></a> : <a href={href} {...(href?.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}>{children}</a>,
    }}>{document.markdown}</Markdown></div>
    {footer}
  </article><aside className="outline-nav" aria-label={t.contents}><h2>{t.contents}</h2><TableOfContents language={language} sections={sections}/></aside></div>;
}
