import 'server-only';
import { route, ApiError, DOCS, REPO } from './public-api';

/** MCP server definition: the tools are the same calls as the REST API in /api/v1. */

export const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26'];
export const SERVER = { name: 'tasmac-ledger', title: 'TASMAC Ledger', version: '1.0.0', websiteUrl: 'https://tasmac.reclaimchennai.city' };
export const INSTRUCTIONS =
  'Open data on Tamil Nadu TASMAC liquor shops, prices and sales. Prices are the printed MRP in rupees. ' +
  'Stock is read every 20 minutes from TASMAC\'s public feed across about 4,800 shops; sales are worked out from falling stock, so they are a floor. ' +
  'A trading day runs 11 am to 11 am. Use search to turn a name into an id, then the get_ tools. ' +
  `Docs ${DOCS}. Bulk data ${REPO}/releases/latest.`;

type Prop = { type: string; description: string; enum?: string[] };
const S = (description: string, e?: string[]): Prop => ({ type: 'string', description, ...(e ? { enum: e } : {}) });
const I = (description: string): Prop => ({ type: 'integer', description });
const N = (description: string): Prop => ({ type: 'number', description });
const PAGE = { limit: I('Rows, 1 to 500 (default 50)'), offset: I('Rows to skip') };
const CATS = ['BRANDY', 'WHISKY', 'RUM', 'VODKA', 'GIN', 'BEER', 'WINE', 'OTHER'];

interface Tool {
  name: string;
  title: string;
  description: string;
  props: Record<string, Prop>;
  required?: string[];
  path: (a: Record<string, string>) => string[];
}

export const TOOLS: Tool[] = [
  { name: 'search', title: 'Search', description: 'Find shops, bottlings, brands and makers by name, or a shop by its number. Returns ids for the other tools.', props: { q: S('Text or a shop number') }, required: ['q'], path: () => ['search'] },
  { name: 'overview', title: 'Overview', description: 'Shops reporting now, bottles and stock value on hand, and the last complete trading day statewide.', props: {}, path: () => ['overview'] },
  {
    name: 'list_products', title: 'List bottlings', description: 'Bottlings (one brand in one size) with current MRP, maker and stock in shops now.',
    props: { q: S('Name or maker contains'), category: S('Drink', CATS), brand_id: I('Only this brand'), maker_id: I('Only this maker'), in_stock: S('"1" for only bottlings in some shop now'), sort: S('Order', ['mrp', 'shops', 'bottles', 'value', 'product', 'size']), dir: S('Direction', ['asc', 'desc']), ...PAGE },
    path: () => ['products'],
  },
  { name: 'get_product', title: 'Bottling detail', description: 'One bottling with its full MRP history back to 2012, the last 30 days of sales and where it is stocked.', props: { sku_id: I('Bottling id') }, required: ['sku_id'], path: (a) => ['products', a.sku_id] },
  { name: 'list_brands', title: 'List brands', description: 'Brands with price range, sizes and reach.', props: { q: S('Name contains'), category: S('Drink', CATS), ...PAGE }, path: () => ['brands'] },
  { name: 'get_brand', title: 'Brand detail', description: 'One brand and every bottling of it.', props: { brand_id: I('Brand id') }, required: ['brand_id'], path: (a) => ['brands', a.brand_id] },
  { name: 'list_makers', title: 'List makers', description: 'Distilleries, breweries and importers that supply TASMAC.', props: { q: S('Name or city contains') }, path: () => ['makers'] },
  {
    name: 'find_shops', title: 'Find shops', description: 'Shops nearest a point (give lat and lon), or shops filtered by district or address text.',
    props: { lat: N('Latitude'), lon: N('Longitude'), district_id: I('Only this district'), q: S('Address, taluk or shop number'), ...PAGE },
    path: () => ['shops'],
  },
  { name: 'get_shop', title: 'Shop detail', description: 'One shop: address, location, every bottling in stock now and its last 30 days of sales.', props: { shop_no: I('TASMAC shop number') }, required: ['shop_no'], path: (a) => ['shops', a.shop_no] },
  { name: 'list_districts', title: 'Districts', description: 'The 38 districts with shop counts and stock on hand, and their ids.', props: {}, path: () => ['districts'] },
  {
    name: 'sales_daily', title: 'Daily sales', description: 'Sales per trading day since 10 Aug 2026, statewide or one district, split by drink. Bottles, rupees, litres, pure alcohol.',
    props: { from: S('First day YYYY-MM-DD'), to: S('Last day YYYY-MM-DD'), district_id: I('Only this district') },
    path: () => ['sales', 'daily'],
  },
  { name: 'sales_by_district', title: 'Sales by district', description: 'Every district\'s sales for one trading day (default the last complete day).', props: { day: S('YYYY-MM-DD') }, path: () => ['sales', 'districts'] },
  {
    name: 'top_products', title: 'Best sellers', description: 'Best-selling bottlings over a window (default the last 7 complete days).',
    props: { from: S('YYYY-MM-DD'), to: S('YYYY-MM-DD'), district_id: I('Only this district'), by: S('Rank by', ['sales_rupees', 'bottles']), limit: I('1 to 200') },
    path: () => ['sales', 'top-products'],
  },
  { name: 'price_index', title: 'TASMAC price index', description: 'What the same bottles cost each month since Sep 2012 (=100), each drink, Tamil Nadu CPI beside it, and the dated price rises.', props: {}, path: () => ['prices', 'index'] },
];

export const toolList = TOOLS.map((t) => ({
  name: t.name,
  title: t.title,
  description: t.description,
  inputSchema: { type: 'object', properties: t.props, ...(t.required ? { required: t.required } : {}), additionalProperties: false },
  annotations: { title: t.title, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
}));

export type Msg = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, unknown> };

export function handle(m: Msg): object | null {
  const id = m.id ?? null;
  const ok = (result: object) => ({ jsonrpc: '2.0', id, result });
  const err = (code: number, message: string) => ({ jsonrpc: '2.0', id, error: { code, message } });
  if (m.id === undefined) return null; // a notification: nothing to answer
  switch (m.method) {
    case 'initialize': {
      const asked = String(m.params?.protocolVersion ?? '');
      return ok({
        protocolVersion: VERSIONS.includes(asked) ? asked : VERSIONS[1],
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER,
        instructions: INSTRUCTIONS,
      });
    }
    case 'ping':
      return ok({});
    case 'tools/list':
      return ok({ tools: toolList });
    case 'tools/call': {
      const name = String(m.params?.name ?? '');
      const tool = TOOLS.find((t) => t.name === name);
      if (!tool) return err(-32602, `Unknown tool: ${name}`);
      const raw = (m.params?.arguments ?? {}) as Record<string, unknown>;
      const args = Object.fromEntries(Object.entries(raw).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)]));
      for (const r of tool.required ?? []) if (!args[r]) return err(-32602, `${r} is required`);
      try {
        const data = route(tool.path(args), args) as Record<string, unknown>;
        return ok({ content: [{ type: 'text', text: JSON.stringify(data) }], structuredContent: data });
      } catch (e) {
        const msg = e instanceof ApiError ? e.message : 'Something went wrong on our side';
        if (!(e instanceof ApiError)) console.error('mcp', name, e);
        return ok({ content: [{ type: 'text', text: msg }], isError: true });
      }
    }
    case 'resources/list':
      return ok({ resources: [] });
    case 'prompts/list':
      return ok({ prompts: [] });
    default:
      return err(-32601, `Method not found: ${m.method}`);
  }
}

