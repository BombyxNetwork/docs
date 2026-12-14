import type { Viewport } from 'next';
import { Navigation } from './navigation';
import { readRepositoryDocuments } from '@/lib/repository-docs';
import { messages, type Language } from '@/lib/i18n';
import { themeBootstrap } from '@/lib/theme';
import '@/app/globals.css';
export const viewport: Viewport = { themeColor: '#ffffff' };
export function DocumentLayout({ children, language }: { children: React.ReactNode; language: Language }) {
  const documents = readRepositoryDocuments();
  return <html lang={language === 'zh' ? 'zh-CN' : 'en'} data-scroll-behavior="smooth" data-theme="light" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: themeBootstrap }} /><link rel="mask-icon" href="/icons/safari-pinned-tab.svg" color="#000000" /></head><body><a href="#main-content" className="skip-link">{messages[language].skip}</a><Navigation language={language} repositoryDocs={documents.map(({ href, title, group, slug, language, description }) => ({ href, title, group, slug, language, description }))} searchIndex={documents.filter(d => d.language === language).flatMap(d => d.searchEntries)} /><main>{children}</main></body></html>;
}
