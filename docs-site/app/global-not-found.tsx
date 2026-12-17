import type { Metadata } from 'next';
import { themeBootstrap } from '@/kit/lib/theme';
import BrandNotFound from '../kit/components/brand-not-found';

export const metadata: Metadata = {
  title: '404 — Bombyx',
  robots: { index: false, follow: false },
  icons: { icon: '/icons/android-chrome-192x192.png' },
};

export default function GlobalNotFound() {
  return <html lang="en" data-theme="light" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: themeBootstrap }} /></head><body className="b404-document"><BrandNotFound /></body></html>;
}
