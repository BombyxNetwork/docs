import type { Metadata } from 'next';
import { readRepositoryDocuments, type RepositoryDocument } from './repository-docs.ts';
import { type Language } from './i18n.ts';

export const siteUrl = new URL(process.env.NEXT_PUBLIC_DOCS_URL || 'https://docs.bombyx.network');
export const siteName = "Bombyx Docs";
export const siteTitle = "Bombyx Docs \u2014 Guides, APIs & protocol specifications";
export const siteDescription = "Learn to run nodes, build smart contracts, and integrate with Bombyx. Developer guides, SDKs, API references, and post-quantum protocol specifications.";
export const siteKeywords = ["Bombyx documentation", "Bombyx SDK", "smart contracts", "node RPC", "contract IDL", "post-quantum blockchain", "developer guides"];
export const socialImage = { url: '/og.png', width: 1200, height: 630, type: 'image/png', alt: "Bombyx Docs \u2014 Guides, APIs & protocol specifications" };

export const siteMetadata: Metadata = {
  metadataBase: siteUrl,
  applicationName: siteName,
  title: { default: siteTitle, template: `%s — ${siteName}` },
  description: siteDescription,
  keywords: siteKeywords,
  creator: 'Bombyx', publisher: 'Bombyx',
  category: 'technology',
  manifest: '/manifest.webmanifest',
  appleWebApp: { title: siteName, capable: false },
  formatDetection: { telephone: false },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large' } },
  openGraph: { type: 'website', siteName, title: siteTitle, description: siteDescription, locale: 'en_US', images: [socialImage] },
  twitter: { card: 'summary_large_image', title: siteTitle, description: siteDescription, images: [socialImage] },
};

export function documentationLayoutMetadata(language: Language): Metadata {
  if (language === 'en') return siteMetadata;
  const title = 'Bombyx 文档 — 开发指南、API 与协议规范';
  const description = '学习运行 Bombyx 节点、开发智能合约和集成应用。查阅开发指南、SDK、API 参考与抗量子区块链协议规范。';
  return { ...siteMetadata, title: { default: title, template: '%s — Bombyx 文档' }, description,
    keywords: [...siteKeywords, 'Bombyx 文档', '抗量子区块链', '智能合约', '开发指南'],
    openGraph: { ...siteMetadata.openGraph, title, description, locale: 'zh_CN' },
    twitter: { ...siteMetadata.twitter, title, description },
  };
}

export function documentAlternates(href: string, documents: RepositoryDocument[]) {
  const page = documents.find(d => d.href === href);
  const base = href.replace(/^\/zh(?=\/|$)/, '') || '/';
  const languages: Record<string, string> = {};
  if (base === '/' || documents.some(d => d.href === base && d.language === 'en')) languages.en = base;
  const zh = base === '/' ? '/zh' : `/zh${base}`;
  if (base === '/' || documents.some(d => d.href === zh && !d.sourcePath.startsWith('docs/en/'))) languages['zh-CN'] = zh;
  const canonical = page?.language === 'zh' && page.sourcePath.startsWith('docs/en/') ? base : href;
  languages['x-default'] = languages.en || languages['zh-CN'] || canonical;
  return { canonical, languages };
}

export function documentMetadata(language: Language, slug: string[] = []): Metadata {
  const documents = readRepositoryDocuments();
  const href = `${language === 'zh' ? '/zh' : ''}${slug.length ? `/${slug.join('/')}` : language === 'en' ? '/' : ''}`;
  const document = documents.find(d => d.href === href && d.language === language);
  if (slug.length && !document) return { title: '404', robots: { index: false, follow: false } };
  const base = documentationLayoutMetadata(language);
  const title = document ? `${document.title} — ${language === 'zh' ? 'Bombyx 文档' : siteName}`
    : language === 'zh' ? 'Bombyx 文档 — 开发指南、API 与协议规范' : siteTitle;
  const description = (document?.description || base.description || siteDescription).replace(/\s+/g, ' ').trim();
  const summary = description.length > 200 ? `${description.slice(0, 197)}…` : description;
  const alternates = documentAlternates(href, documents);
  const contentLanguage = document?.sourcePath.startsWith('docs/en/') ? 'en' : language;
  return {
    title: { absolute: title }, description: summary,
    keywords: [...siteKeywords, ...(document ? [document.title, document.group] : []), ...(language === 'zh' ? ['Bombyx 文档', '抗量子区块链'] : [])],
    alternates,
    openGraph: { ...base.openGraph, title, description: summary, url: alternates.canonical, type: document ? 'article' : 'website', locale: contentLanguage === 'zh' ? 'zh_CN' : 'en_US', alternateLocale: Object.keys(alternates.languages).filter(lang => lang !== 'x-default' && lang !== (contentLanguage === 'zh' ? 'zh-CN' : 'en')).map(lang => lang === 'zh-CN' ? 'zh_CN' : 'en_US') },
    twitter: { ...base.twitter, title, description: summary },
  };
}
