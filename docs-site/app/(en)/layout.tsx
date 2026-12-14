import { documentationLayoutMetadata } from '@/lib/seo';
import { DocumentLayout } from '@/components/document-layout';
export { viewport } from '@/components/document-layout';
export const metadata = documentationLayoutMetadata('en');
export default function Layout({ children }: { children: React.ReactNode }) { return <DocumentLayout language="en">{children}</DocumentLayout>; }
