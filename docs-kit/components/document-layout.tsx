import type { Viewport } from 'next';
import { Navigation } from './navigation';
import { readRepositoryDocuments } from '../lib/repository-docs';
import { messages, type Language } from '../lib/i18n';
import { sites } from '../lib/sites';
import { navigationGroups } from '../lib/navigation';
import { searchIndexUrl } from '../lib/search-index';
import { themeBootstrap } from '../lib/theme';
export const viewport: Viewport = { themeColor: '#ffffff' };

export function DocumentLayout({ children, language }: { children: React.ReactNode; language: Language }) {
  const documents = readRepositoryDocuments();
  const groups = navigationGroups(documents, language).map(group => ({
    ...group, documents: group.documents.map(({ href, title }) => ({ href, title })),
  }));
  const t = messages[language];
  return <html lang={language === 'zh' ? 'zh-CN' : 'en'} data-scroll-behavior="smooth" data-theme="light" suppressHydrationWarning>
    <head><script dangerouslySetInnerHTML={{ __html: themeBootstrap }} /><link rel="mask-icon" href="/icons/safari-pinned-tab.svg" color="#000000" /></head>
    <body>
      <a href="#main-content" className="skip">{t.skip}</a>
      <div className="shell">
        <Navigation language={language} groups={groups} indexUrl={searchIndexUrl(language, documents)}/>
        <div className="content">
          <main id="main-content">{children}</main>
          <footer>
            <a href={sites.home}>Bombyx</a>
            <a href={sites.ecosystem}>{language === 'en' ? 'Ecosystem' : '生态'}</a>
            <a href={sites.wallet}>{language === 'en' ? 'Wallet' : '钱包'}</a>
            <a href={sites.faucet}>{language === 'en' ? 'Faucet' : '水龙头'}</a>
            <a href={sites.console}>{language === 'en' ? 'Console' : '控制台'}</a>
            <a href={sites.provider}>{language === 'en' ? 'Provider' : '供应商'}</a>
            <a href={sites.discord}>Discord</a>
            <a href={sites.github}>GitHub</a>
          </footer>
        </div>
      </div>
    </body>
  </html>;
}
