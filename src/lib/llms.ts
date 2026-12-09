import 'server-only';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { STATIC_PAGES } from './agent-index';
import { overview } from './public-api';
import { OPENAPI } from './openapi';
import { API_BASE, DOCS, MCP_URL, REPO, SITE } from './public-api-urls';
import { pageMarkdown } from './agent-md';

const inr = (n: number | null | undefined) => (n == null ? 'n/a' : `Rs ${Math.round(n / 1e7).toLocaleString('en-IN')} crore`);

/** /llms.txt per llmstxt.org: title, summary, then sections of links. */
export function llmsTxt(): string {
  let live = '';
  try {
    const o = overview();
    const d = o.last_complete_day;
    live = `\nRight now ${o.shops_reporting_now.toLocaleString('en-IN')} of ${o.shops_registered.toLocaleString('en-IN')} shops reporting, ${o.bottles_in_shops_now.toLocaleString('en-IN')} bottles on shelves worth ${inr(o.stock_value_rupees)} at MRP.` +
      (d ? ` On ${d.day}, the last complete trading day, shops sold ${d.bottles.toLocaleString('en-IN')} bottles worth Rs ${d.sales_crore_rupees} crore.` : '') + '\n';
  } catch {
    /* the summary still stands without live numbers */
  }
  return `# TASMAC Ledger

> Open data on Tamil Nadu's state liquor retailer TASMAC. Stock in about 4,800 shops is read from TASMAC's public feed every 20 minutes and kept, so falling stock gives daily sales by shop, district and bottling since 10 Aug 2026. Prices are TASMAC's printed MRP, with every price list back to 2012 and a monthly TASMAC price index. English and Tamil. Built by Reclaim Chennai, MIT licence.
${live}
Notes for agents
- Every page is also Markdown. Send \`Accept: text/markdown\` or add \`.md\` to the path (${SITE}/index.md, ${SITE}/shops/1001.md).
- Every page is also in Tamil under /ta/ (${SITE}/ta/shops/1001, ${SITE}/ta/shops/1001.md).
- Sales are worked out from falling stock, so they are a floor. A trading day runs 11 am to 11 am. Dry days have no sales.
- Money is in rupees at MRP. 1 crore = 10 million, 1 lakh = 100,000.
- For numbers, prefer the JSON API or the MCP server over reading pages.

## API

- [API guide](${DOCS}) with endpoints, examples and fair use
- [OpenAPI 3.1](${API_BASE}/openapi.json), a machine-readable description of the REST API at ${API_BASE}
- [MCP server](${MCP_URL}), Streamable HTTP, read-only, no key. Tools for search, bottlings, brands, shops, districts, daily sales and the price index
- [API catalog](${SITE}/.well-known/api-catalog), an RFC 9727 linkset

## Pages

${STATIC_PAGES.map((p) => `- [${p.title}](${SITE}${p.path === '/' ? '/index' : p.path}.md), ${p.about.charAt(0).toLowerCase() + p.about.slice(1)}`).join('\n')}
- Individual pages are /catalogue/{sku_id}, /brands/{brand_id}, /shops/{shop_no}, /near/{area} (for example /near/velachery), /districts/{district_id}, /suppliers/{maker_id}, /types/{drink}. All are in the [sitemap](${SITE}/sitemap.xml)

## Data

- [GitHub repository](${REPO}) with code, plain CSV open data and how it is made
- [Latest data release](${REPO}/releases/latest) with every file zipped as CSV and Parquet, a SQLite database, the raw 20-minute stock readings, the original TASMAC price list PDFs, posters
- [Data dictionary](${REPO}/blob/main/opendata/README.md)

## Optional

- [Full text for agents](${SITE}/llms-full.txt), this file plus the method, the data dictionary and the API reference in one document
`;
}

function apiReference(): string {
  const lines = [`## API reference\n\nBase URL ${API_BASE} (also ${SITE}/api/v1). JSON, GET only, open CORS, no key.\n`];
  for (const [path, ops] of Object.entries(OPENAPI.paths)) {
    const op = (ops as { get: { summary: string; parameters?: { name: string; in: string; description: string; required?: boolean }[] } }).get;
    lines.push(`### GET ${path}\n\n${op.summary}.`);
    const ps = op.parameters ?? [];
    if (ps.length) lines.push('\n' + ps.map((p) => `- \`${p.name}\` (${p.in}${p.required ? ', required' : ''}) ${p.description}`).join('\n'));
    lines.push('');
  }
  return lines.join('\n');
}

let full: { at: number; text: string } | null = null;

/** /llms-full.txt: the overview, the method page, the data dictionary and the API reference. */
export async function llmsFullTxt(): Promise<string> {
  if (full && Date.now() - full.at < 3600_000) return full.text;
  const strip = (md: string) => md.replace(/^---\n[\s\S]*?\n---\n/, '').trim();
  const method = await pageMarkdown('/method', 'en').then((r) => (r.status === 200 ? strip(r.md) : ''), () => '');
  let dict = '';
  try {
    dict = readFileSync(join(process.cwd(), 'opendata', 'README.md'), 'utf8').replace(/^# Open data/m, '## Data dictionary');
  } catch {
    dict = `## Data dictionary\n\nSee ${REPO}/blob/main/opendata/README.md`;
  }
  const text = [llmsTxt(), '## Method\n\n' + method.replace(/^# /gm, '### ').replace(/^## /gm, '### '), dict, apiReference()].join('\n\n');
  full = { at: Date.now(), text };
  return text;
}
