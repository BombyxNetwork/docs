import '../globals.css';
import { documentationLayoutMetadata } from '@/kit/lib/seo';
import { DocumentLayout } from '@/kit/components/document-layout';
export { viewport } from '@/kit/components/document-layout';
export const metadata = documentationLayoutMetadata('zh');
export default function Layout({ children }: { children: React.ReactNode }) { return <DocumentLayout language="zh">{children}</DocumentLayout>; }
