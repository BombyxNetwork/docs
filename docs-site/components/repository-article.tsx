import Link from 'next/link';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Children, isValidElement, type ComponentProps, type ReactNode } from 'react';
import { repositoryMarkdown, type RepositoryDocument } from '@/lib/repository-docs';
import { sites } from '@/lib/sites';
import { messages, type Language } from '@/lib/i18n';
import { CodeBlock } from './code-block';
import { ReadingTools, TableOfContents } from './reading-tools';
import { contentsHeadings, sdkReferenceLanguage } from '@/lib/sdk-reference';
import { SdkSwitcher } from './sdk-switcher';

function Pre({ children, language }: { children?: ReactNode; language: Language }) {
  const child = Children.toArray(children)[0];
  if (isValidElement<ComponentProps<'code'>>(child)) {
    const text = String(child.props.children ?? '').replace(/\n$/, '');
    const label = /language-([^\s]+)/.exec(child.props.className ?? '')?.[1] ?? 'text';
    return <CodeBlock text={text} label={label} language={language} />;
  }
  return <pre>{children}</pre>;
}
const heading = (tag: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6') => function Heading({ id, children }: ComponentProps<'h2'>) {
  const Tag = tag;
  return <Tag id={id}><a href={`#${id}`}>{children}<span className="heading-hash" aria-hidden="true">#</span></a></Tag>;
};
export function RepositoryArticle({ document, published, sdkCounterpartSections }: { document: RepositoryDocument; published: string[]; sdkCounterpartSections: RepositoryDocument['headings'] }) {
  const language = document.language;
  const t = messages[language];
  const sdk = sdkReferenceLanguage(document);
  const sections = contentsHeadings(document);
  return <div className="reading-layout"><article id="main-content" className="article repository-article" lang={language === "zh" ? "zh-CN" : "en"}>
    <div className="breadcrumb"><Link href={language === "en" ? "/" : "/zh"}>{t.docs}</Link><span>/</span><span>{t[document.group]}</span></div>
    <header className="article-header"><h1 id={document.titleId}>{document.title}</h1>{sdk && <SdkSwitcher key={document.href} current={sdk} language={language} headings={document.headings} counterpartSections={sdkCounterpartSections} />}<ReadingTools language={language} text={document.markdown} source={`${sites.github}/blob/main/${document.sourcePath}`} /></header>
    <details className="mobile-contents"><summary>{t.contents}</summary><TableOfContents language={language} sections={sections}/></details>
    <div className="repository-content"><Markdown remarkPlugins={[remarkGfm, [repositoryMarkdown, { sourcePath: document.sourcePath, published, language }]]} components={{
      span: ({ node, children }) => typeof node?.properties['data-repository-svg'] === 'string' ? <span className="repository-svg" dangerouslySetInnerHTML={{ __html: node.properties['data-repository-svg'] }} /> : <span>{children}</span>,
      pre: ({ children }) => <Pre language={language}>{children}</Pre>,
      h1: heading('h1'), h2: heading('h2'), h3: heading('h3'), h4: heading('h4'), h5: heading('h5'), h6: heading('h6'),
      table: ({ children }) => <div className="table-wrap" tabIndex={0} aria-label={t.table}><table>{children}</table></div>,
      a: ({ href, children }) => href?.startsWith('/') ? <Link href={href}>{children}</Link> : <a href={href} {...(href?.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}>{children}</a>,
    }}>{document.markdown}</Markdown></div>
    <footer className="article-footer"><span>{t.title}</span></footer>
  </article><aside className="contents" aria-label={t.contents}><p>{t.contents}</p><TableOfContents language={language} sections={sections}/></aside></div>;
}
