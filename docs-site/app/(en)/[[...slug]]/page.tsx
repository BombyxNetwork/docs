import { DocumentPage, documentMetadata } from '@/kit/components/document-page';
import { documentParams, readRepositoryDocuments } from '@/kit/lib/repository-docs';
export const dynamicParams = false;
export function generateStaticParams() { return documentParams(readRepositoryDocuments(), 'en'); }
export async function generateMetadata({ params }: { params: Promise<{ slug?: string[] }> }) { return documentMetadata('en', (await params).slug); }
export default async function Page({ params }: { params: Promise<{ slug?: string[] }> }) { return <DocumentPage language="en" slug={(await params).slug} />; }
