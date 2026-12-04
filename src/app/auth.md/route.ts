import { AUTH_MD } from '@/lib/well-known';

export const dynamic = 'force-static';

/** /auth.md: how agents authenticate (they do not need to). */
export function GET() {
  return new Response(AUTH_MD, { headers: { 'Content-Type': 'text/markdown; charset=utf-8', 'Cache-Control': 'public, max-age=3600', 'Access-Control-Allow-Origin': '*' } });
}
