import type { SearchEntry } from './search.ts';

const indexes = new Map<string, Promise<SearchEntry[]>>();

export function loadSearch(url: string, retry = false) {
  const cached = indexes.get(url);
  if (cached) return cached;
  if (!retry && globalThis.navigator?.onLine === false) return Promise.reject(new Error('Offline'));
  const pending = fetch(url).then(async response => {
    if (!response.ok) throw new Error(`Search returned ${response.status}`);
    const entries: SearchEntry[] = await response.json();
    if (!Array.isArray(entries)) throw new Error('Invalid search index');
    return entries;
  }).catch(error => {
    indexes.delete(url);
    throw error;
  });
  indexes.set(url, pending);
  return pending;
}
