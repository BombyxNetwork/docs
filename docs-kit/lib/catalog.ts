import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import type { Language } from './i18n.ts';

export type Site = 'docs' | 'developers';
export type Page = { source: string; route: string; oldRoute: string | null };
export type Group = { en: string; zh: string; pages: Page[]; index?: string };
type Catalog = Record<Site, Group[]> & { redirects: Record<string, string>; developerRedirects: Record<string, string> };
export const catalog: Catalog = JSON.parse(readFileSync(path.resolve('..', 'docs/pages.json'), 'utf8'));
export const sitesList: Site[] = ['docs', 'developers'];
export const pages = sitesList.flatMap(site => catalog[site].flatMap(group => group.pages.map(page => ({ ...page, site }))));
export const bySource = new Map(pages.map(page => [page.source, page]));
export const localized = (route: string, language: Language) => language === 'en' ? route : '/zh' + (route === '/' ? '' : route);
export const sdkFallback = (source: string) => /^reference\/sdk-(typescript|python)\.md$/.test(source);

export function validateCatalog(root: string, data = catalog) {
  const sources = new Set<string>();
  const old = new Set(Object.keys(data.redirects));
  const folders = ['concepts', 'guides', 'reference', 'specs', 'tutorials', 'developers'];
  for (const site of sitesList) {
    const routes = new Set(['/']);
    const add = (route: string, file: string) => {
      if (!/^\/[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(route) || /^\/zh(\/|$)/.test(route) || routes.has(route) || (site === 'docs' && old.has(route))) {
        throw Error(`docs/pages.json: invalid or duplicate route ${route} for ${file}`);
      }
      routes.add(route);
      if (site === 'docs') old.add(route);
    };
    for (const group of data[site]) {
      if (group.index) add(group.index, group.en);
      for (const { source, route, oldRoute } of group.pages) {
        if (!folders.includes(source.split('/')[0]) || !/^[a-z]+\/[a-z0-9-]+\.md$/.test(source) || sources.has(source)) {
          throw Error(`docs/pages.json: invalid or duplicate source ${source}`);
        }
        sources.add(source);
        add(route, source);
        const original = '/' + source.replace(/\.md$/, '').replace(/^tutorials\/index$/, 'tutorials');
        const moved = site === 'developers' && !source.startsWith('developers/');
        if (oldRoute !== (moved ? original : null) || (site === 'docs' && route !== original) || (oldRoute && old.has(oldRoute))) {
          throw Error(`docs/pages.json: invalid legacy route for ${source}: ${oldRoute}`);
        }
        if (oldRoute) old.add(oldRoute);
        for (const prefix of sdkFallback(source) ? ['docs/en/'] : ['docs/en/', 'docs/']) {
          if (!existsSync(path.join(root, prefix + source))) throw Error(`Missing document: ${prefix}${source}`);
        }
      }
    }
  }
  const developerRoutes = new Set(['/', ...data.developers.flatMap(group => [...(group.index ? [group.index] : []), ...group.pages.map(page => page.route)])]);
  for (const [from, to] of Object.entries(data.developerRedirects)) {
    if (!/^\/[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(from) || /^\/zh(\/|$)/.test(from) || developerRoutes.has(from) || !developerRoutes.has(to)) {
      throw Error(`docs/pages.json: invalid developer redirect ${from} -> ${to}`);
    }
  }
  for (const folder of folders) {
    const dir = path.join(root, 'docs/en', folder);
    if (!existsSync(dir)) continue;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isFile() && entry.name.endsWith('.md') && !sources.has(folder + '/' + entry.name)) {
        throw Error(`docs/pages.json: unregistered docs/en/${folder}/${entry.name}`);
      }
    }
  }
}
