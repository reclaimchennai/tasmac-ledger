import { CONTENT_SIGNAL, SITE } from '@/lib/public-api-urls';

/**
 * The origin's robots.txt. Cloudflare's managed block (training crawlers
 * disallowed, `User-agent: *` with its own Content-Signal) is prepended at the
 * edge, so this part does not repeat `User-agent: *`. It names the AI search and
 * user-triggered fetchers, which are welcome, and points at the sitemap and the
 * agent catalog.
 */
export const dynamic = 'force-static';

const BODY = `# TASMAC Ledger: open data on Tamil Nadu's liquor shops, prices and sales.
# Every page is also Markdown: send Accept: text/markdown, or add .md to the path.
# API docs https://api.reclaim.city/docs/#tasmac  Overview ${SITE}/llms.txt

User-agent: OAI-SearchBot
User-agent: Claude-SearchBot
User-agent: PerplexityBot
User-agent: ChatGPT-User
User-agent: Claude-User
User-agent: Perplexity-User
User-agent: DuckAssistBot
Content-Signal: ${CONTENT_SIGNAL}
Allow: /
Disallow: /api/list
Disallow: /api/search
Disallow: /api/md

Sitemap: ${SITE}/sitemap.xml
Agentmap: ${SITE}/.well-known/ai-catalog.json
`;

export function GET() {
  return new Response(BODY, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}
