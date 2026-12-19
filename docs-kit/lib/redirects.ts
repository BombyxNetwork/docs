import { catalog, localized, sitesList } from './catalog.ts';
import { sites } from './sites.ts';

const languages = ['en', 'zh'] as const;
const rule = ([from, to]: string[]) => from + ' ' + to + ' 301\n';

export function redirectRules(origin = sites.developers, data = catalog) {
  const developer = (route: string, language: 'en' | 'zh') => new URL(localized(route, language), origin).href;
  const moved = new Map<string, string>();
  for (const { oldRoute, route } of sitesList.flatMap(site => data[site].flatMap(group => group.pages))) {
    if (!oldRoute) continue;
    for (const language of languages) moved.set(localized(oldRoute, language), developer(route, language));
  }
  const rules = Object.entries(data.redirects).flatMap(([from, to]) => {
    const target = data.developerRedirects[to];
    return target ? languages.map(language => [localized(from, language), developer(target, language)]) : [[from, moved.get(to) ?? to]];
  });
  return [...rules, ...moved].map(rule).join('');
}

export function developerRedirectRules(data = catalog) {
  return Object.entries(data.developerRedirects).flatMap(([from, to]) => languages.map(language => [localized(from, language), localized(to, language)])).map(rule).join('');
}
