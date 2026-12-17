import { redirectRules } from '@/kit/lib/redirects';

export const dynamic = 'force-static';
export function GET() {
  return new Response(redirectRules(), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
