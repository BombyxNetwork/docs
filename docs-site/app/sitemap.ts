import type { MetadataRoute } from 'next';

export const dynamic = 'force-static';
import { readRepositoryDocuments } from '@/lib/repository-docs';
import { documentAlternates, siteUrl } from '@/lib/seo';

export default function sitemap(): MetadataRoute.Sitemap {
  const documents = readRepositoryDocuments();
  const paths = ['/', '/zh', ...documents.filter(d => !(d.language === 'zh' && d.sourcePath.startsWith('docs/en/'))).map(d => d.href)];
  return paths.map(href => ({ url: new URL(href, siteUrl).href,
    alternates: { languages: Object.fromEntries(Object.entries(documentAlternates(href, documents).languages).map(([language, path]) => [language, new URL(path, siteUrl).href])) },
  }));
}
