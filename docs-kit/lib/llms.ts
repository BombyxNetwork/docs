import { readRepositoryDocuments } from './repository-docs.ts';
import { navigationGroups } from './navigation.ts';
import { siteDescription, siteName, siteUrl } from './seo.ts';

const url = (href: string) => new URL(href, siteUrl).href;
const englishGroups = () => navigationGroups(readRepositoryDocuments(), 'en');
const text = (body: string) => new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

export function llmsIndex(groups = englishGroups()) {
  const sections = groups.map(group => `## ${group.title}\n\n` + group.documents.map(doc => `- [${doc.title}](${url(doc.href)})${doc.description ? ': ' + doc.description : ''}`).join('\n'));
  return [`# ${siteName}`, `> ${siteDescription}`, ...sections].join('\n\n') + '\n';
}

export function llmsFull(groups = englishGroups()) {
  return groups.flatMap(group => group.documents).map(doc => {
    const body = doc.markdown.replace(/^\s*# .*\n+/, '').trim();
    return `# ${doc.title}\n\nURL: ${url(doc.href)}\n\n${body}\n`;
  }).join('\n');
}

export const llmsIndexResponse = () => text(llmsIndex());
export const llmsFullResponse = () => text(llmsFull());
