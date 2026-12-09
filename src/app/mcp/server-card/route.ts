import { serverCardV1 } from '@/lib/well-known';

/** The MCP server card in the current format (SEP-2127, schema v1). The gateway serves the same at api.reclaim.city/tasmac/mcp/server-card. */
export function GET() {
  return new Response(JSON.stringify(serverCardV1(), null, 2), {
    headers: {
      'Content-Type': 'application/mcp-server-card+json',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
