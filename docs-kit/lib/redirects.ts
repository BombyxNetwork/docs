import { catalog, localized, pages } from './catalog.ts';
import { sites } from './sites.ts';

export function redirectRules(origin = sites.developers) {
  const moved = new Map<string, string>();
  for (const { oldRoute, route } of pages) {
    if (!oldRoute) continue;
    for (const language of ['en', 'zh'] as const) {
      moved.set(localized(oldRoute, language), new URL(localized(route, language), origin).href);
    }
  }
  const rules = Object.entries(catalog.redirects).map(([from, to]) => [from, moved.get(to) ?? to]);
  return [...rules, ...moved].map(([from, to]) => from + ' ' + to + ' 301\n').join('');
}
