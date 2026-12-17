import type { Language } from './i18n.ts';
export type SearchEntry = { href: string; title: string; context: string; text: string; language: Language };
export function searchDocs(query: string, index: SearchEntry[], language: Language) {
  const entries = index.filter(entry => entry.language === language);
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return entries.filter(entry => !entry.href.includes('#')).slice(0, 5);
  return entries.map(entry => {
    const title = entry.title.toLowerCase();
    const corpus = `${entry.context} ${title} ${entry.text}`.toLowerCase();
    return { ...entry, score: terms.every(term => corpus.includes(term)) ? terms.reduce((score, term) => score + (title.includes(term) ? 5 : 1), title === terms.join(' ') ? 10 : 0) : 0 };
  }).filter(entry => entry.score > 0).sort((a, b) => b.score - a.score).slice(0, 10);
}
export function excerpt(text: string, query: string) {
  const term = query.trim().split(/\s+/)[0]?.toLowerCase();
  const index = term ? text.toLowerCase().indexOf(term) : 0;
  const start = Math.max(0, index - 45);
  return `${start ? '…' : ''}${text.slice(start, start + 150)}${text.length > start + 150 ? '…' : ''}`;
}

export function crossSearch(origin: string, language: Language, query: string) {
  const target = new URL(language === 'zh' ? '/zh' : '/', origin);
  target.searchParams.set('q', query);
  return target.href;
}
