import 'server-only';
import { readDb } from './db';
import { allAreas, areaPath } from './areas';

/** Every public page, for the sitemap and llms.txt. */

export const STATIC_PAGES: { path: string; title: string; about: string }[] = [
  { path: '/', title: 'Ledger', about: 'Statewide stock on hand at MRP, shops reporting, what the state holds by drink, and what is moving today' },
  { path: '/db', title: 'Sales dashboard', about: 'Daily sales since 10 Aug 2026 by drink and district, per head, festivals such as Deepavali, the TASMAC price index, and posters' },
  { path: '/shops', title: 'Shops', about: 'All TASMAC shops on a map and in a ledger, with stock and last report' },
  { path: '/near', title: 'Shops by area', about: 'The TASMAC shops near every area (taluk) of Tamil Nadu, each with its shops, addresses, map links and live stock' },
  { path: '/catalogue', title: 'Catalogue', about: 'Every bottling with its MRP, maker and reach' },
  { path: '/dry-days', title: 'Dry days', about: 'Whether TASMAC is open today, the four dry days of the year (Republic Day, Independence Day, Milad-un-Nabi, Gandhi Jayanti) and the sales records for each past one' },
  { path: '/elite', title: 'Elite price list', about: 'The imported and premium range sold at TASMAC Elite shops, with MRP, how many Elite shops stock each bottling, and the Elite shops' },
  { path: '/brands', title: 'Brands', about: 'Brands with price range, sizes and reach' },
  { path: '/districts', title: 'Districts', about: 'The 38 districts with shops, stock and taluks' },
  { path: '/suppliers', title: 'Makers', about: 'Distilleries, breweries and importers that supply TASMAC' },
  { path: '/privacy', title: 'Privacy', about: 'What the site, the API, the MCP server and the Telegram bot keep, and what they do not' },
  { path: '/terms', title: 'Terms of use', about: 'Free use, fair use of the API and MCP server, reuse of the data, no warranty' },
  { path: '/method', title: 'Method', about: 'How the feed is read, how sales are worked out, and what the numbers can and cannot say' },
];

export function dynamicPaths(): string[] {
  const d = readDb();
  const col = (sql: string) => (d.prepare(sql).raw().all() as unknown[][]).map((r) => String(r[0]));
  return [
    ...col("SELECT DISTINCT category FROM liquor_type WHERE category IS NOT NULL ORDER BY 1").map((c) => `/types/${c}`),
    ...col('SELECT district_id FROM district ORDER BY 1').map((i) => `/districts/${i}`),
    ...allAreas().map(areaPath),
    ...col('SELECT supplier_id FROM supplier ORDER BY 1').map((i) => `/suppliers/${i}`),
    ...col('SELECT product_line_id FROM product_line ORDER BY 1').map((i) => `/brands/${i}`),
    ...col('SELECT sku_id FROM sku ORDER BY 1').map((i) => `/catalogue/${i}`),
    ...col('SELECT shop_no FROM shop WHERE ever_reported = 1 ORDER BY 1').map((i) => `/shops/${i}`),
  ];
}
