import 'server-only';
import { createHash } from 'node:crypto';
import { API_BASE, DOCS, MCP_CARD, MCP_URL, REPO, SITE } from './public-api-urls';
import { SERVER, INSTRUCTIONS, VERSIONS, toolList } from './mcp';
import { search as apiSearch } from './public-api';

/** Discovery documents under /.well-known (rewritten here by next.config.mjs). */

const HOST = new URL(SITE).host;

export const SKILL_MD = `---
name: tasmac-data
description: Look up Tamil Nadu TASMAC liquor prices (MRP), shops, stock and daily sales, and the TASMAC price index since 2012, from the TASMAC Ledger open data API.
---

# TASMAC data

TASMAC is Tamil Nadu's state liquor retailer, about 4,800 shops. TASMAC Ledger reads
every shop's stock from TASMAC's public feed every 20 minutes and keeps it, so falling
stock gives sales. Prices are the printed MRP in rupees, with every TASMAC price list
back to 2012.

## When to use

- The price of a brand or bottle at TASMAC, now or in an earlier year
- Which shops near a place have a bottle in stock
- How much Tamil Nadu, or one district, sold on a day, a festival or a week
- How TASMAC prices moved against inflation

## How

Use the MCP server at ${MCP_URL} (Streamable HTTP, no key) or the REST API at
${API_BASE} (OpenAPI at ${API_BASE}/openapi.json). Both are read-only JSON.

1. Turn a name into an id with \`GET ${API_BASE}/search?q=old%20monk\`.
2. Get detail: \`/products/{sku_id}\` (price history, sales, stock by district),
   \`/brands/{brand_id}\`, \`/shops/{shop_no}\` (stock now), \`/districts\`.
3. Shops near a point: \`/shops?lat=13.06&lon=80.25\`. On the site, every area (taluk) has a page
   of its shops and their stock, such as ${SITE}/near/velachery (index at ${SITE}/near).
4. Sales: \`/sales/daily?from=2026-11-06&to=2026-11-08\`, \`/sales/districts?day=2026-11-07\`,
   \`/sales/top-products\`.
5. Price index: \`/prices/index\` (10 Sep 2012 = 100, with Tamil Nadu CPI).

For bulk analysis download the CSV or Parquet zips from ${REPO}/releases/latest.

## Read the numbers right

- Sales are worked out from falling stock, so they are a floor. They start 10 Aug 2026.
- A trading day runs 11 am to 11 am. Dry days have no rows.
- Money is rupees at MRP. 1 crore = 10,000,000. 1 lakh = 100,000.
- Every page on ${SITE} is also Markdown: add \`.md\` to the path.
- Cite "TASMAC Ledger, Reclaim Chennai" with the page or API URL.
`;

const sha = (s: string) => 'sha256:' + createHash('sha256').update(s, 'utf8').digest('hex');

export function serverCard() {
  return {
    $schema: 'https://static.modelcontextprotocol.io/schemas/mcp-server-card/v1.json',
    version: '1.0',
    protocolVersion: '2025-06-18',
    serverInfo: SERVER,
    description: 'Read-only open data on Tamil Nadu TASMAC liquor shops, MRP prices since 2012, stock and daily sales.',
    instructions: INSTRUCTIONS,
    documentationUrl: DOCS,
    iconUrl: `${SITE}/flag-chola.png`,
    transport: { type: 'streamable-http', endpoint: `${SITE}/mcp` },
    capabilities: { tools: { listChanged: false } },
    authentication: { required: false },
    tools: toolList,
  };
}

/**
 * The server card in the current format (MCP SEP-2127, schema v1), served at
 * /mcp/server-card and by the gateway at ${MCP_CARD}. No tools list; clients
 * read that from tools/list. The older card stays at /.well-known/mcp/server-card.json.
 */
export function serverCardV1() {
  const remote = (url: string) => ({ type: 'streamable-http', url, supportedProtocolVersions: VERSIONS });
  return {
    $schema: 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json',
    name: 'city.reclaim/tasmac',
    version: SERVER.version,
    title: SERVER.title,
    description: 'Tamil Nadu TASMAC liquor MRP since 2012, shops, stock and daily sales',
    websiteUrl: SITE,
    remotes: [remote(MCP_URL), remote(`${SITE}/mcp`)],
    repository: { source: 'github', url: REPO },
  };
}

export function apiCatalog() {
  return {
    linkset: [
      {
        anchor: API_BASE,
        'service-desc': [{ href: `${API_BASE}/openapi.json`, type: 'application/vnd.oai.openapi+json' }],
        'service-doc': [{ href: DOCS, type: 'text/html' }],
        status: [{ href: `${API_BASE}/overview`, type: 'application/json' }],
      },
      {
        anchor: `${SITE}/api/v1`,
        'service-desc': [{ href: `${SITE}/api/v1/openapi.json`, type: 'application/vnd.oai.openapi+json' }],
        'service-doc': [{ href: DOCS, type: 'text/html' }],
      },
      {
        anchor: MCP_URL,
        'service-desc': [{ href: MCP_CARD, type: 'application/mcp-server-card+json' }],
        'service-doc': [{ href: DOCS, type: 'text/html' }],
      },
      {
        anchor: `${SITE}/mcp`,
        'service-desc': [
          { href: `${SITE}/mcp/server-card`, type: 'application/mcp-server-card+json' },
          { href: `${SITE}/.well-known/mcp/server-card.json`, type: 'application/json' },
        ],
        'service-doc': [{ href: DOCS, type: 'text/html' }],
      },
    ],
  };
}

export function skillsIndex() {
  return {
    $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
    skills: [
      {
        name: 'tasmac-data',
        type: 'skill-md',
        description: 'Look up TASMAC liquor prices, shops, stock and daily sales in Tamil Nadu, and the TASMAC price index since 2012.',
        url: `${SITE}/.well-known/agent-skills/tasmac-data/SKILL.md`,
        digest: sha(SKILL_MD),
      },
    ],
  };
}

export function aiCatalog() {
  return {
    specVersion: '1.0',
    host: { displayName: 'TASMAC Ledger, Reclaim Chennai', identifier: `did:web:${HOST}`, documentationUrl: DOCS },
    entries: [
      {
        identifier: `urn:air:${HOST}:server:tasmac-ledger`,
        displayName: 'TASMAC Ledger MCP server',
        type: 'application/mcp-server-card+json',
        url: MCP_CARD,
        description: 'Read-only tools for TASMAC prices, shops, stock and daily sales in Tamil Nadu.',
        representativeQueries: [
          'what is the price of a quarter of Old Monk at TASMAC',
          'which TASMAC shops near Mylapore have stock',
          'how much did TASMAC sell on Deepavali',
          'how much have TASMAC prices risen since 2012',
        ],
      },
      {
        identifier: `urn:air:${HOST}:api:tasmac-v1`,
        displayName: 'TASMAC Ledger REST API',
        type: 'application/vnd.oai.openapi+json',
        url: `${API_BASE}/openapi.json`,
        description: 'The same data as plain JSON over HTTP GET.',
        representativeQueries: ['TASMAC daily sales by district', 'TASMAC MRP history of a brand', 'list TASMAC shops in Madurai'],
      },
      {
        identifier: `urn:air:${HOST}:skill:tasmac-data`,
        displayName: 'TASMAC data skill',
        type: 'text/markdown',
        url: `${SITE}/.well-known/agent-skills/tasmac-data/SKILL.md`,
        description: 'How to use the TASMAC Ledger data and read its numbers right.',
        representativeQueries: ['TASMAC beer price in Chennai', 'Tamil Nadu liquor sales per day'],
      },
    ],
  };
}

export const SEARCH_INSTRUCTIONS =
  'Use this search API to find bottlings, brands, makers and shops across this site with keywords or a shop number, instead of crawling individual pages. Results are returned in Markdown.';
export const SEARCH_ENDPOINT = `${SITE}/.well-known/search?q={query}`;

/** /.well-known/search: Cloudflare's Search for Agents shape, over the site's own search. */
export function searchMarkdown(q: string): string {
  const { results } = apiSearch({ q });
  const label = { product: 'Bottling', brand: 'Brand', shop: 'Shop', maker: 'Maker' } as Record<string, string>;
  const lines = [`# Search results for: "${q.replace(/"/g, "'")}"`, ''];
  if (!results.length) lines.push('Nothing matched. Try part of a brand name, a maker, a town or a shop number.');
  for (const r of results) {
    lines.push(`- **${label[r.kind] ?? r.kind}** [${r.title}](${r.url}.md), ${r.subtitle}. JSON ${API_BASE}/${r.kind === 'product' ? 'products' : r.kind === 'maker' ? 'makers' : r.kind + 's'}${r.kind === 'maker' ? '?q=' + encodeURIComponent(r.title) : '/' + r.id}`);
  }
  lines.push('', `More: the REST API ${DOCS}, the MCP server ${MCP_URL}.`, '');
  return lines.join('\n');
}

export const AUTH_MD = `# TASMAC Ledger auth.md

No authentication. Every endpoint of TASMAC Ledger is public and read-only, for people and agents alike.

- **Who.** any agent, bot or program. No registration, no account, no API key, no token.
- **Endpoints.** the REST API at ${API_BASE} (OpenAPI ${API_BASE}/openapi.json), the MCP server at ${MCP_URL}, every page as Markdown, and the search at ${SITE}/.well-known/search?q={query}.
- **Credentials.** none. Send no Authorization header. Requests that carry one are treated the same as those that do not.
- **Fair use.** keep to a few requests a second and cache what you fetch; answers change every 20 minutes at most. For bulk work download the files at ${REPO}/releases/latest instead of paging the API.
- **Docs.** ${DOCS}
`;
