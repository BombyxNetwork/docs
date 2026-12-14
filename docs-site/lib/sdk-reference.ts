import type { Language } from './i18n.ts';
import type { RepositoryDocument, RepositoryLink } from './repository-docs.ts';

export type SdkLanguage = 'typescript' | 'python';
export const sdkPreferenceKey = 'bombyx-sdk-language';
export const sdkSearchTextLimit = 512;

export function sdkReferenceLanguage(document: Pick<RepositoryLink, 'group' | 'slug'>): SdkLanguage | undefined {
  if (document.group !== 'reference') return;
  if (document.slug === 'sdk-typescript') return 'typescript';
  if (document.slug === 'sdk-python') return 'python';
}

export function contentsHeadings(document: Pick<RepositoryDocument, 'group' | 'slug' | 'headings'>) {
  return sdkReferenceLanguage(document) ? document.headings.filter(heading => heading.depth === 2) : document.headings;
}

export function sdkSectionId(headings: RepositoryDocument['headings'], hash: string) {
  let id: string;
  try { id = decodeURIComponent(hash.replace(/^#/, '')); } catch { return; }
  let section: string | undefined;
  for (const heading of headings) {
    if (heading.depth === 2) section = heading.id;
    if (heading.id === id) return section;
  }
}

export function sdkReferenceHref(language: Language, sdk: SdkLanguage, headings: RepositoryDocument['headings'], hash = '', inViewId?: string, targetHeadings = headings) {
  const section = sdkSectionId(headings, inViewId ?? hash);
  const shared = targetHeadings.find(heading => heading.depth === 2 && heading.id === section)?.id;
  return `${language === 'zh' ? '/zh' : ''}/reference/sdk-${sdk}${shared ? `#${encodeURIComponent(shared)}` : ''}`;
}
