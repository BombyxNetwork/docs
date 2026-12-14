import type { MetadataRoute } from 'next';

export const dynamic = 'force-static';
import { siteUrl } from '@/lib/seo';

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/404.html'] }, sitemap: new URL('/sitemap.xml', siteUrl).href };
}
