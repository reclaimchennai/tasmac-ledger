import { route, ApiError } from '@/lib/public-api';
import { OPENAPI } from '@/lib/openapi';

export const dynamic = 'force-dynamic';

/**
 * The public read-only API. Also reachable as https://api.reclaim.city/tasmac/v1/...
 * (Caddy rewrites that prefix onto this route). Open CORS, no key.
 */
const HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'X-Content-Type-Options': 'nosniff',
};

const json = (body: unknown, status = 200, cache = 'public, max-age=300') =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...HEADERS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache },
  });

export async function GET(req: Request, ctx: { params: Promise<{ path?: string[] }> }) {
  const seg = (await ctx.params).path ?? [];
  if (seg.length === 1 && seg[0] === 'openapi.json') return json(OPENAPI, 200, 'public, max-age=3600');
  const params = Object.fromEntries(new URL(req.url).searchParams) as Record<string, string>;
  try {
    return json(route(seg, params));
  } catch (e) {
    if (e instanceof ApiError) return json({ error: e.message }, e.status, 'no-store');
    console.error('api/v1', seg.join('/'), e);
    return json({ error: 'Something went wrong on our side' }, 500, 'no-store');
  }
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: { ...HEADERS, 'Access-Control-Max-Age': '86400' } });
}
