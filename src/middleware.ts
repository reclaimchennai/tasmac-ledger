import { NextResponse, type NextRequest } from 'next/server';

/**
 * Agent-facing headers and Markdown negotiation for every page.
 *
 * - `Accept: text/markdown` (preferred over text/html), or a `.md` path such as
 *   /shops/1001.md or /index.md, is rewritten to /api/md, which returns the page
 *   as Markdown.
 * - HTML pages carry `Vary: Accept`, a Content-Signal header and Link headers
 *   pointing at the API catalog, the OpenAPI description, the docs, llms.txt and
 *   the Markdown version of the page (RFC 8288).
 */

const SIGNAL = 'search=yes, ai-input=yes, ai-train=no';
const API = 'https://api.reclaim.city/tasmac/v1';

const NOT_PAGES = /^\/(api|_next|mcp|\.well-known|db\/posters|llms|robots\.txt|sitemap|favicon|flag-|auth\.md$)/;

function qOf(part: string): number {
  const m = /;\s*q=([0-9.]+)/.exec(part);
  return m ? Number(m[1]) : 1;
}

/** True when the client ranks text/markdown at least as high as text/html. */
function prefersMarkdown(accept: string): boolean {
  if (!accept.includes('text/markdown')) return false;
  let md = 0;
  let html = 0;
  for (const part of accept.split(',')) {
    const t = part.trim().split(';')[0].toLowerCase();
    if (t === 'text/markdown') md = Math.max(md, qOf(part));
    else if (t === 'text/html') html = Math.max(html, qOf(part));
  }
  return md > 0 && md >= html;
}

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (req.headers.get('x-tasmac-md') || NOT_PAGES.test(pathname)) return NextResponse.next();

  const mdSuffix = pathname.endsWith('.md');
  if (!mdSuffix && /\.[a-z0-9]{2,5}$/i.test(pathname)) return NextResponse.next(); // a static file

  const page = mdSuffix ? (pathname === '/index.md' ? '/' : pathname.slice(0, -3)) : pathname;
  if (mdSuffix || prefersMarkdown(req.headers.get('accept') ?? '')) {
    const url = req.nextUrl.clone();
    url.pathname = '/api/md';
    url.search = `?path=${encodeURIComponent(page + search)}`;
    // The route handler can see the original query instead of the rewritten one, so the
    // page travels in a request header as well.
    const headers = new Headers(req.headers);
    headers.set('x-md-path', page + search);
    return NextResponse.rewrite(url, { request: { headers } });
  }

  const res = NextResponse.next();
  const md = page === '/' ? '/index.md' : `${page}.md`;
  res.headers.set('Vary', 'Accept');
  res.headers.set('Content-Signal', SIGNAL);
  res.headers.set(
    'Link',
    [
      `<${md}>; rel="alternate"; type="text/markdown"`,
      '</.well-known/api-catalog>; rel="api-catalog"',
      `<${API}/openapi.json>; rel="service-desc"; type="application/vnd.oai.openapi+json"`,
      '<https://api.reclaim.city/docs/#tasmac>; rel="service-doc"; type="text/html"',
      '</llms.txt>; rel="describedby"; type="text/plain"',
      '</sitemap.xml>; rel="sitemap"; type="application/xml"',
    ].join(', '),
  );
  return res;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image).*)'],
};
