import Link from 'next/link';
import { notFound } from 'next/navigation';
import { readRepositoryDocuments } from '@/lib/repository-docs';
import { messages, type Language } from '@/lib/i18n';
import { navigationGroups } from '@/lib/navigation';
import { sites } from '@/lib/sites';
import { RepositoryArticle } from './repository-article';
import { contentsHeadings, sdkReferenceLanguage } from '@/lib/sdk-reference';

export { documentMetadata } from '@/lib/seo';

export function DocumentPage({ language, slug = [] }: { language: Language; slug?: string[] }) {
  const documents = readRepositoryDocuments();
  if (slug.length) {
    const document = documents.find(d => d.language === language && d.href === `${language === 'zh' ? '/zh' : ''}/${slug.join('/')}`);
    if (!document) notFound();
    const sdk = sdkReferenceLanguage(document);
    const counterpart = sdk && documents.find(d => d.language === language && sdkReferenceLanguage(d) === (sdk === 'typescript' ? 'python' : 'typescript'));
    return <RepositoryArticle document={document} published={documents.map(d => d.sourcePath)} sdkCounterpartSections={counterpart ? contentsHeadings(counterpart) : []} />;
  }
  const t = messages[language];
  return <div className="reading-layout"><article className="article docs-home" id="main-content">
    <header className="article-header"><h1>{t.title}</h1><p className="description">{t.intro}</p></header>
    {navigationGroups(documents, language).map(group => <section key={group.title}><h2>{group.title}</h2><ul className="document-list">{group.documents.map(doc => <li key={doc.href}><Link href={doc.href}>{doc.title}</Link>{doc.description && <p>{doc.description}</p>}</li>)}</ul></section>)}
    <footer className="article-footer"><a href={sites.github}>GitHub</a></footer>
  </article></div>;
}
