import type { RepositoryLink } from './repository-docs.ts';
import type { Language } from './i18n.ts';
import { catalog, localized, type Site } from './catalog.ts';
import { currentSite } from './sites.ts';

export function navigationGroups(documents: RepositoryLink[], language: Language, site: Site = currentSite) {
  const lookup = new Map(documents.filter(doc => doc.language === language).map(doc => [doc.href, doc]));
  return catalog[site].map(group => {
    const index = group.index && localized(group.index, language);
    const items = group.pages.map(page => lookup.get(localized(page.route, language))!);
    return { title: group[language], index, documents: items };
  });
}
