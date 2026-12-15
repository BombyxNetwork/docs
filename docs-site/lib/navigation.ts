import type { DocGroup, RepositoryLink } from './repository-docs.ts';
import { messages, type Language } from './i18n.ts';
const tasks: [DocGroup, string?][][] = [
  [['guides', 'quickstart'], ['guides', 'public-devnet'], ['guides', 'node-operations'], ['guides', 'wallet']],
  [['concepts', 'overview'], ['concepts', 'proof-of-useful-work'], ['concepts', 'ai-orders'], ['concepts', 'keys-and-transactions'], ['concepts', 'contracts'], ['concepts', 'glossary']],
  [['guides', 'contract-quickstart'], ['tutorials'], ['specs', 'contract-idl'], ['specs', 'standard-contracts']],
  [['guides', 'ai-service-customer'], ['guides', 'ai-service-provider'], ['guides', 'arbitrator'], ['specs', 'service-pricing'], ['specs', 'client-api']],
  [['guides', 'mining'], ['specs', 'pool-api']],
  [['guides', 'sdk']],
  [['reference', 'node-rpc'], ['reference', 'explorer-api'], ['reference', 'wallet-api'], ['reference', 'sdk-typescript'], ['reference', 'sdk-python']],
  [['specs', 'node-rpc'], ['specs', 'explorer-api'], ['specs', 'wallet-api']],
];
export function navigationGroups(documents: RepositoryLink[], language: Language) {
  const docs = documents.filter(d => d.language === language);
  const used = new Set<string>();
  const groups = tasks.map((entries, index) => ({ title: messages[language].groups[index], documents: entries.flatMap(([group, slug]) => {
    const matches = docs.filter(d => d.group === group && (slug === undefined || d.slug === slug));
    if (group === 'tutorials') matches.sort((a, b) => a.slug === 'index' ? -1 : b.slug === 'index' ? 1 : a.slug.localeCompare(b.slug));
    matches.forEach(d => used.add(d.href));
    return matches;
  }) }));
  groups[groups.length - 1].documents.push(...docs.filter(d => !used.has(d.href)));
  return groups;
}
export function languageHref(pathname: string, language: Language, documents: Pick<RepositoryLink, 'href'>[]) {
  const home = language === 'en' ? '/' : '/zh';
  const base = pathname.replace(/^\/zh(?=\/|$)/, '') || '/';
  const target = language === 'en' ? base : `/zh${base === '/' ? '' : base}`;
  return documents.some(d => d.href === target) ? target : home;
}
