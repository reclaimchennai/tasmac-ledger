import { pageMarkdown, estimateTokens } from '@/lib/agent-md';
import { CONTENT_SIGNAL, SITE } from '@/lib/public-api-urls';

export const dynamic = 'force-dynamic';

/**
 * A page as Markdown (src/middleware.ts sends `Accept: text/markdown` and `.md`
 * requests here). A /ta/ address (x-md-lang) or `?lang=ta` gives the Tamil page.
 */
export async function GET(req: Request) {
  const raw = req.headers.get('x-md-path') ?? new URL(req.url).searchParams.get('path') ?? '/';
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/api/')) return new Response('Bad path', { status: 400 });
  const pageUrl = new URL(raw, 'http://localhost');
  const cookieLang = /(?:^|;\s*)tasmac-lang=(ta|en)/.exec(req.headers.get('cookie') ?? '')?.[1] as 'ta' | 'en' | undefined;
  const asked = req.headers.get('x-md-lang') ?? pageUrl.searchParams.get('lang');
  const lang = asked === 'ta' || asked === 'en' ? asked : cookieLang ?? 'en';
  const prefix = lang === 'ta' ? '/ta' : '';
  pageUrl.searchParams.delete('lang');

  const r = await pageMarkdown(pageUrl.pathname + pageUrl.search, lang);
  if (r.location) {
    const to = new URL(r.location, SITE);
    return Response.redirect(`${SITE}${prefix}${to.pathname === '/' ? '/index' : to.pathname}.md${to.search}`, 308);
  }
  return new Response(r.md, {
    status: r.status,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      Vary: 'Accept',
      'Cache-Control': r.status === 200 ? 'public, max-age=300' : 'no-store',
      'Content-Signal': CONTENT_SIGNAL,
      'x-markdown-tokens': String(estimateTokens(r.md)),
      'Content-Language': lang,
      Link: `<${SITE}${prefix}${pageUrl.pathname === '/' && prefix ? '' : pageUrl.pathname}>; rel="canonical"; type="text/html"`,
      'Access-Control-Allow-Origin': '*',
    },
  });
}
