import type { Metadata, MetadataRoute } from 'next';
import { readRepositoryDocuments, type RepositoryDocument } from './repository-docs.ts';
import { type Language } from './i18n.ts';

import { currentSite, sites } from './sites.ts';
import { catalog, localized } from './catalog.ts';
import { messages } from './i18n.ts';

const developer = currentSite === 'developers';
export const siteUrl = new URL(sites[currentSite]);
export const siteName = developer ? 'Bombyx Developers' : 'Bombyx Docs';
const chineseName = developer ? 'Bombyx 开发者' : 'Bombyx 文档';
export const siteTitle = developer ? 'Build on Bombyx — Bombyx Developers' : 'Bombyx Docs — Wallet, AI services and network operations';
export const siteDescription = developer ? 'Build Rust smart contracts, use the TypeScript and Python SDKs, and explore Bombyx APIs.' : messages.en.intro;
export const siteKeywords = developer ? ['Bombyx SDK', 'smart contracts', 'node RPC', 'contract IDL'] : ['Bombyx wallet', 'AI services', 'mining', 'node operations'];
export const socialImage = { url: '/og.png', width: 1200, height: 630, type: 'image/png', alt: siteName };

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
  const title = chineseName;
  const description = developer ? '使用 Rust 开发智能合约，查阅 TypeScript 和 Python SDK、API 参考与协议规范。' : messages.zh.intro;
  return { ...siteMetadata, title: { default: title, template: '%s — ' + chineseName }, description,
    keywords: [...siteKeywords, chineseName, '抗量子区块链'],
    openGraph: { ...siteMetadata.openGraph, title, description, locale: 'zh_CN' },
    twitter: { ...siteMetadata.twitter, title, description },
  };
}

export function documentAlternates(href: string, documents: RepositoryDocument[]) {
  const page = documents.find(d => d.href === href);
  const base = href.replace(/^\/zh(?=\/|$)/, '') || '/';
  const directory = catalog[currentSite].some(group => group.index === base);
  const languages: Record<string, string> = {};
  if (base === '/' || directory || documents.some(d => d.href === base && d.language === 'en')) languages.en = base;
  const zh = base === '/' ? '/zh' : `/zh${base}`;
  if (base === '/' || directory || documents.some(d => d.href === zh && !d.sourcePath.startsWith('docs/en/'))) languages['zh-CN'] = zh;
  const canonical = page?.language === 'zh' && page.sourcePath.startsWith('docs/en/') ? base : href;
  languages['x-default'] = languages.en || languages['zh-CN'] || canonical;
  return { canonical, languages };
}

export function documentMetadata(language: Language, slug: string[] = []): Metadata {
  const documents = readRepositoryDocuments();
  const href = localized('/' + slug.join('/'), language);
  const document = documents.find(d => d.href === href);
  const directory = catalog[currentSite].find(group => group.index && localized(group.index, language) === href);
  const label = document?.title || directory?.[language];
  if (slug.length && !label) return { title: '404', robots: { index: false, follow: false } };
  const base = documentationLayoutMetadata(language);
  const title = label ? label + ' — ' + (language === 'zh' ? chineseName : siteName)
    : language === 'zh' ? chineseName : siteTitle;
  const description = (document?.description || base.description || siteDescription).replace(/\s+/g, ' ').trim();
  const summary = description.length > 200 ? `${description.slice(0, 197)}…` : description;
  const alternates = documentAlternates(href, documents);
  const contentLanguage = document?.sourcePath.startsWith('docs/en/') ? 'en' : language;
  return {
    title: { absolute: title }, description: summary,
    keywords: [...siteKeywords, ...(document ? [document.title, document.group] : []), ...(language === 'zh' ? [chineseName, '抗量子区块链'] : [])],
    alternates,
    openGraph: { ...base.openGraph, title, description: summary, url: alternates.canonical, type: document ? 'article' : 'website', locale: contentLanguage === 'zh' ? 'zh_CN' : 'en_US', alternateLocale: Object.keys(alternates.languages).filter(lang => lang !== 'x-default' && lang !== (contentLanguage === 'zh' ? 'zh-CN' : 'en')).map(lang => lang === 'zh-CN' ? 'zh_CN' : 'en_US') },
    twitter: { ...base.twitter, title, description: summary },
  };
}

export function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/404.html'] }, sitemap: new URL('/sitemap.xml', siteUrl).href };
}

export function sitemap(): MetadataRoute.Sitemap {
  const documents = readRepositoryDocuments();
  const indexes = catalog[currentSite].flatMap(group => group.index ? [group.index, '/zh' + group.index] : []);
  const paths = ['/', '/zh', ...indexes, ...documents.filter(d => !(d.language === 'zh' && d.sourcePath.startsWith('docs/en/'))).map(d => d.href)];
  return paths.map(href => ({ url: new URL(href, siteUrl).href,
    alternates: { languages: Object.fromEntries(Object.entries(documentAlternates(href, documents).languages).map(([language, path]) => [language, new URL(path, siteUrl).href])) },
  }));
}
