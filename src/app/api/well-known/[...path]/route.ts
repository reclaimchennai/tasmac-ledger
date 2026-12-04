import { aiCatalog, apiCatalog, serverCard, skillsIndex, searchMarkdown, SKILL_MD } from '@/lib/well-known';

export const dynamic = 'force-dynamic';

/** /.well-known/* (next.config.mjs rewrites it here). */
const CORS = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=3600' };

export async function GET(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const p = (await ctx.params).path.join('/');
  const json = (body: unknown, type = 'application/json') =>
    new Response(JSON.stringify(body, null, 2), { headers: { ...CORS, 'Content-Type': `${type}; charset=utf-8` } });
  switch (p) {
    case 'api-catalog':
      return json(apiCatalog(), 'application/linkset+json');
    case 'ai-catalog.json':
      return json(aiCatalog());
    case 'mcp/server-card.json':
    case 'mcp.json':
      return json(serverCard());
    case 'agent-skills/index.json':
      return json(skillsIndex());
    case 'search': {
      const q = new URL(req.url).searchParams.get('q')?.trim() ?? '';
      if (!q) return new Response('# Search\n\nAdd ?q= with what to look for.\n', { status: 400, headers: { ...CORS, 'Content-Type': 'text/markdown; charset=utf-8' } });
      return new Response(searchMarkdown(q), {
        headers: { ...CORS, 'Cache-Control': 'public, max-age=300', 'Content-Type': 'text/markdown; charset=utf-8', 'Accept-Query': 'text/plain' },
      });
    }
    case 'agent-skills/tasmac-data/SKILL.md':
      return new Response(SKILL_MD, { headers: { ...CORS, 'Content-Type': 'text/markdown; charset=utf-8' } });
  }
  return new Response('Not found', { status: 404 });
}
