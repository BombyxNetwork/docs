'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { Language } from '@/lib/i18n';
import type { RepositoryDocument } from '@/lib/repository-docs';
import { sdkPreferenceKey, sdkReferenceHref, sdkSectionId, type SdkLanguage } from '@/lib/sdk-reference';

export function SdkSwitcher({ current, language, headings, counterpartSections }: { current: SdkLanguage; language: Language; headings: RepositoryDocument['headings']; counterpartSections: RepositoryDocument['headings'] }) {
  const [section, setSection] = useState<string>();
  useEffect(() => {
    let frame = 0;
    const sections = headings.filter(heading => heading.depth === 2).map(heading => document.getElementById(heading.id)).filter((element): element is HTMLElement => element !== null);
    const update = () => {
      const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      let active: string | undefined;
      for (const element of sections) {
        const margin = parseFloat(getComputedStyle(element).scrollMarginTop) || 0;
        if (element.getBoundingClientRect().top <= padding + margin + 1) active = element.id;
      }
      setSection(active ?? sdkSectionId(headings, window.location.hash));
      frame = 0;
    };
    const fromHash = () => {
      const id = sdkSectionId(headings, window.location.hash);
      if (id) setSection(id); else update();
    };
    const scroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    fromHash();
    window.addEventListener('scroll', scroll, { passive: true });
    window.addEventListener('resize', scroll);
    window.addEventListener('hashchange', fromHash);
    return () => {
      window.removeEventListener('scroll', scroll);
      window.removeEventListener('resize', scroll);
      window.removeEventListener('hashchange', fromHash);
      cancelAnimationFrame(frame);
    };
  }, [headings]);
  const remember = (sdk: SdkLanguage) => {
    try { window.localStorage.setItem(sdkPreferenceKey, sdk); } catch { return; }
  };
  return <nav className="sdk-switcher" aria-label={language === 'zh' ? 'SDK 语言' : 'SDK language'}>
    {(['typescript', 'python'] as const).map(sdk => <Link key={sdk} href={sdkReferenceHref(language, sdk, headings, '', section, sdk === current ? headings : counterpartSections)} aria-current={sdk === current ? 'page' : undefined} onClick={() => remember(sdk)} onAuxClick={() => remember(sdk)}>{sdk === 'typescript' ? 'TypeScript' : 'Python'}</Link>)}
  </nav>;
}
