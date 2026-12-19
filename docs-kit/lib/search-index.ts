import { createHash } from 'node:crypto';
import { readRepositoryDocuments } from './repository-docs';
import type { Language } from './i18n';

function index(language: Language, documents = readRepositoryDocuments()) {
  const entries = documents.filter(doc => doc.language === language).flatMap(doc => doc.searchEntries);
  const body = JSON.stringify(entries);
  const hash = createHash('sha256').update(body).digest('hex').slice(0, 16);
  return { file: `${language}.${hash}.json`, body };
}

export function searchIndexUrl(language: Language, documents: ReturnType<typeof readRepositoryDocuments>) {
  return '/search/' + index(language, documents).file;
}

export function generateStaticParams() {
  return (['en', 'zh'] as const).map(language => ({ file: index(language).file }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const data = index(file.startsWith('zh.') ? 'zh' : 'en');
  if (file !== data.file) return new Response(null, { status: 404 });
  return new Response(data.body, { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
