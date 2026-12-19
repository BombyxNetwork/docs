import Link from 'next/link';
import { notFound } from 'next/navigation';
import { readRepositoryDocuments } from '../lib/repository-docs';
import { messages, type Language } from '../lib/i18n';
import { navigationGroups } from '../lib/navigation';
import { localized } from '../lib/catalog';
import { RepositoryArticle } from './repository-article';
import { contentsHeadings, sdkReferenceLanguage } from '../lib/sdk-reference';
import { Icon } from '../icon';
import { SiteCard } from './site-card';

export { documentMetadata } from '../lib/seo';

export function DocumentPage({ language, slug = [], overview }: { language: Language; slug?: string[]; overview?: React.ReactNode }) {
  if (!slug.length && overview) return overview;
  const documents = readRepositoryDocuments();
  const href = localized('/' + slug.join('/'), language);
  const groups = navigationGroups(documents, language);
  const index = groups.find(group => group.index === href);
  if (slug.length && !index) {
    const document = documents.find(d => d.href === href);
    if (!document) notFound();
    const sdk = sdkReferenceLanguage(document);
    const counterpart = sdk && documents.find(d => d.language === language && sdkReferenceLanguage(d) === (sdk === 'typescript' ? 'python' : 'typescript'));
    const order = groups.flatMap(g => g.documents);
    const position = order.indexOf(document);
    const previous = order[position - 1];
    const next = order[position + 1];
    const t = messages[language];
    return <RepositoryArticle document={document} sdkCounterpartSections={counterpart ? contentsHeadings(counterpart) : []} footer={(previous || next) &&
      <nav className="pager" aria-label={t.pager}>
        {previous && <Link href={previous.href} rel="prev" className="pager-previous"><span><Icon name="chevron" size={15}/>{t.previous}</span><strong>{previous.title}</strong></Link>}
        {next && <Link href={next.href} rel="next" className="pager-next"><span>{t.next}<Icon name="chevron" size={15}/></span><strong>{next.title}</strong></Link>}
      </nav>} />;
  }
  const t = messages[language];
  return <div className="reading"><article>
    <h1>{index?.title || t.title}</h1>
    {!index && <><p className="lead">{t.intro}</p><SiteCard language={language}/></>}
    {(index ? [index] : groups).map(group => <section key={group.title}>
      {!index && <h2>{group.title}</h2>}
      <div className="directory">{group.documents.map(doc => <Link key={doc.href} href={doc.href}>
        <Icon name="files"/><div><h3>{doc.title}</h3><p>{doc.description}</p></div><Icon name="chevron"/>
      </Link>)}</div>
    </section>)}
  </article></div>;
}
