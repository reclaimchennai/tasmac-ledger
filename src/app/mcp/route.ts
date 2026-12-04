import { handle, type Msg } from '@/lib/mcp';

export const dynamic = 'force-dynamic';

/**
 * A read-only MCP server over Streamable HTTP, stateless: every POST carries one
 * JSON-RPC message (or a batch) and gets plain JSON back, no session and no SSE
 * stream. Tools are defined in src/lib/mcp.ts.
 */

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version',
};

export async function POST(req: Request) {
  let body: Msg | Msg[];
  try {
    body = await req.json();
  } catch {
    return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, { status: 400, headers: CORS });
  }
  const out = Array.isArray(body) ? body.map(handle).filter(Boolean) : handle(body);
  if (out === null || (Array.isArray(out) && out.length === 0)) return new Response(null, { status: 202, headers: CORS });
  return Response.json(out, { headers: { ...CORS, 'Cache-Control': 'no-store' } });
}

/** No server-initiated stream: this server never sends anything unasked. */
export function GET() {
  return new Response('This MCP server is stateless. POST JSON-RPC messages here.', { status: 405, headers: { ...CORS, Allow: 'POST, OPTIONS' } });
}

export function DELETE() {
  return new Response(null, { status: 405, headers: { ...CORS, Allow: 'POST, OPTIONS' } });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: { ...CORS, 'Access-Control-Max-Age': '86400' } });
}

