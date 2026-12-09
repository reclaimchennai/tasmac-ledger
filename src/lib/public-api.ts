import 'server-only';
import { readDb } from './db';
import { ANALYSIS_FROM, ABV_SQL } from './dashboard';
import * as Q from './queries';
import { priceIndex } from './price-index';

/**
 * The public, read-only API (REST under /api/v1 and the MCP tools at /mcp).
 *
 * Everything here is English, plain JSON, money in rupees at the printed MRP.
 * The site's own /api/list and /api/search return localised, formatted rows for
 * the pages and are not part of the public contract.
 */

import { API_BASE, DOCS, MCP_URL, REPO, SITE } from './public-api-urls';
export { API_BASE, DOCS, REPO, SITE };

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const rs = (paise: number | null | undefined) => (paise == null ? null : Math.round(paise) / 100);
const clamp = (v: string | number | null | undefined, lo: number, hi: number, dflt: number) => {
  const n = Number(v);
  return Number.isFinite(n) && v !== null && v !== '' ? Math.min(hi, Math.max(lo, Math.trunc(n))) : dflt;
};
const isDay = (s: string | null | undefined): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);
const idOf = (s: string | undefined, what: string) => {
  if (!s || !/^\d+$/.test(s)) throw new ApiError(400, `${what} must be a number`);
  return Number(s);
};

export type Params = Record<string, string | undefined>;

/** First and last complete trading days in the sales tables. */
export function salesWindow() {
  const last = (readDb().prepare('SELECT MAX(day) AS day FROM fact_sales').get() as { day: string | null }).day;
  const to = last ? new Date(Date.parse(last + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10) : ANALYSIS_FROM;
  return { from: ANALYSIS_FROM, to };
}

// ─────────────────────────── products ───────────────────────────

const product = (r: Q.SkuRow) => ({
  sku_id: r.sku_id,
  name: r.product_name,
  brand: r.product_line,
  brand_id: r.product_line_id,
  category: r.category,
  liquor_type: r.liquor_type,
  size: r.unit_name,
  volume_ml: r.volume_ml,
  pack_size: r.pack_size,
  premium: !!r.is_premium,
  mrp_rupees: r.mrp,
  delisted: !!r.delisted,
  maker: r.supplier_name,
  maker_id: r.supplier_id,
  maker_type: r.production_type,
  shops_stocking_now: r.shops_stocking,
  bottles_in_shops_now: r.units,
  url: `${SITE}/catalogue/${r.sku_id}`,
});

export function products(p: Params) {
  const limit = clamp(p.limit, 1, 500, 50);
  const offset = clamp(p.offset, 0, 1e6, 0);
  const sort = p.sort && ['mrp', 'shops', 'bottles', 'value', 'product', 'size'].includes(p.sort) ? p.sort : undefined;
  const { rows, total } = Q.skuList({
    search: p.q?.trim() || undefined,
    category: p.category?.toUpperCase() || undefined,
    supplierId: p.maker_id ? idOf(p.maker_id, 'maker_id') : undefined,
    productLineId: p.brand_id ? idOf(p.brand_id, 'brand_id') : undefined,
    inStockOnly: p.in_stock === '1' || p.in_stock === 'true',
    sort,
    dir: p.dir === 'asc' ? 'asc' : p.dir === 'desc' ? 'desc' : undefined,
    limit,
    offset,
  });
  return { total, limit, offset, products: rows.map(product) };
}

export function productDetail(id: string | undefined) {
  const skuId = idOf(id, 'sku_id');
  const r = Q.sku(skuId);
  if (!r) throw new ApiError(404, `No bottling with sku_id ${skuId}`);
  return {
    ...product(r),
    price_history: Q.skuPriceHistory(skuId).map((h) => ({
      mrp_rupees: h.mrp,
      bottle_refund_rupees: h.buyback_amt,
      valid_from: h.observed_from,
      valid_to: h.observed_to,
      source: h.source ?? 'live TASMAC feed',
    })),
    sales_last_30_days: Q.skuDaily(skuId, 30).map((d) => ({
      day: d.day,
      bottles_sold: d.units_sold,
      bottles_received: d.units_received,
      sales_rupees: rs(d.revenue_paise),
      shops_stocking: d.shops_stocking,
    })),
    stock_by_district: Q.skuByDistrict(skuId).map((d) => ({ district_id: d.district_id, district: d.district, shops: d.shops, bottles: d.units })),
  };
}

// ─────────────────────────── brands & makers ───────────────────────────

const brandDto = (b: Q.BrandRow) => ({
  brand_id: b.product_line_id,
  name: b.name,
  maker: b.supplier_name,
  maker_id: b.supplier_id,
  maker_type: b.production_type,
  bottlings: b.variants,
  categories: b.categories?.split(',') ?? [],
  sizes: b.sizes?.split(',') ?? [],
  min_mrp_rupees: b.min_mrp,
  max_mrp_rupees: b.max_mrp,
  shops_stocking_now: b.shops_stocking,
  bottles_in_shops_now: b.units,
  url: `${SITE}/brands/${b.product_line_id}`,
});

export function brands(p: Params) {
  const limit = clamp(p.limit, 1, 500, 50);
  const offset = clamp(p.offset, 0, 1e6, 0);
  const { rows, total } = Q.brandList({ search: p.q?.trim() || undefined, category: p.category?.toUpperCase() || undefined, limit, offset });
  return { total, limit, offset, brands: rows.map(brandDto) };
}

export function brandDetail(id: string | undefined) {
  const lineId = idOf(id, 'brand_id');
  const b = Q.brand(lineId);
  if (!b) throw new ApiError(404, `No brand with brand_id ${lineId}`);
  return { ...brandDto(b), products: Q.skuSiblings(lineId).map(product) };
}

export function makers(p: Params) {
  const rows = Q.supplierList({ search: p.q?.trim() || undefined });
  return {
    total: rows.length,
    makers: rows.map((s) => ({
      maker_id: s.supplier_id,
      name: s.name,
      type: s.production_type,
      city: s.city,
      brands: s.product_lines,
      bottlings: s.skus,
      categories: s.categories?.split(',') ?? [],
      shops_stocking_now: s.shops_stocking,
      url: `${SITE}/suppliers/${s.supplier_id}`,
    })),
  };
}

// ─────────────────────────── shops & districts ───────────────────────────

const shopDto = (s: Q.ShopRow) => ({
  shop_no: s.shop_no,
  district: s.district,
  district_id: s.district_id,
  taluk: s.taluk,
  address: s.address,
  latitude: s.latitude,
  longitude: s.longitude,
  mall_shop: !!s.is_mall_shop,
  bottles_in_stock: s.units,
  stock_value_rupees: rs(s.value_paise),
  bottlings_in_stock: s.sku_count,
  last_report: s.reported_at,
  url: `${SITE}/shops/${s.shop_no}`,
});

export function shops(p: Params) {
  const limit = clamp(p.limit, 1, 500, 50);
  if (p.lat || p.lon) {
    const lat = Number(p.lat);
    const lon = Number(p.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180)
      throw new ApiError(400, 'lat and lon must both be numbers');
    return {
      near: { lat, lon },
      // Closed and never-reporting shops have no stock row; leave them out.
      shops: Q.nearbyShops(lat, lon, Math.min(limit, 50) * 3 + 10).filter((s) => s.units != null).slice(0, Math.min(limit, 50)).map((s) => ({
        shop_no: s.shop_no,
        distance_m: s.distance_m,
        district: s.district,
        taluk: s.taluk,
        address: s.address,
        latitude: s.lat,
        longitude: s.lon,
        bottles_in_stock: s.units,
        stock_value_rupees: rs(s.value_paise),
        last_report: s.reported_at,
        url: `${SITE}/shops/${s.shop_no}`,
      })),
    };
  }
  const offset = clamp(p.offset, 0, 1e6, 0);
  const { rows, total } = Q.shopList({
    districtId: p.district_id ? idOf(p.district_id, 'district_id') : undefined,
    search: p.q?.trim() || undefined,
    limit,
    offset,
  });
  return { total, limit, offset, shops: rows.map(shopDto) };
}

export function shopDetail(id: string | undefined) {
  const no = idOf(id, 'shop_no');
  const s = Q.shop(no);
  if (!s) throw new ApiError(404, `No shop number ${no}`);
  return {
    ...shopDto(s),
    stock: Q.shopStock(no).map((r) => ({
      sku_id: r.sku_id,
      name: r.product_name,
      size: r.unit_name,
      category: r.category,
      maker: r.supplier_name,
      mrp_rupees: r.mrp,
      bottles: r.qty,
    })),
    sales_last_30_days: Q.shopDaily(no, 30).map((d) => ({
      day: d.day,
      bottles_sold: d.units_sold,
      bottles_received: d.units_received,
      sales_rupees: rs(d.revenue_paise),
    })),
  };
}

export function districts() {
  return {
    districts: Q.districts().map((d) => ({
      district_id: d.district_id,
      name: d.district,
      shops: d.shops_registered,
      shops_reporting_now: d.shops_reporting,
      bottles_in_stock: d.units,
      stock_value_rupees: rs(d.value_paise),
      url: `${SITE}/districts/${d.district_id}`,
    })),
  };
}

// ─────────────────────────── sales ───────────────────────────

/**
 * Daily sales, statewide or for one district, by drink. Inferred from falling
 * stock every 20 minutes, so a floor: a bottle sold and restocked between two
 * readings is never seen. A trading day runs 11 am to 11 am.
 */
export function salesDaily(p: Params) {
  const w = salesWindow();
  const from = isDay(p.from) && p.from > w.from ? p.from : w.from;
  const to = isDay(p.to) && p.to < w.to ? p.to : w.to;
  const district = p.district_id ? idOf(p.district_id, 'district_id') : null;
  const rows = readDb()
    .prepare(
      `SELECT f.day, lt.category, SUM(f.units) AS bottles, SUM(f.revenue_paise) AS paise,
              SUM(f.units * s.volume_ml) / 1000.0 AS litres,
              SUM(f.units * s.volume_ml * ${ABV_SQL}) / 1000.0 AS alc
         FROM fact_sales f JOIN sku s ON s.sku_id = f.sku_id
         LEFT JOIN liquor_type lt ON lt.liquor_type_id = s.liquor_type_id
        WHERE f.day BETWEEN ? AND ? AND (? IS NULL OR f.district_id = ?)
        GROUP BY f.day, lt.category ORDER BY f.day`,
    )
    .all(from, to, district, district) as { day: string; category: string | null; bottles: number; paise: number; litres: number; alc: number }[];
  const days = new Map<string, { day: string; bottles: number; sales_rupees: number; litres: number; pure_alcohol_litres: number; by_drink: Record<string, { bottles: number; sales_rupees: number }> }>();
  for (const r of rows) {
    let d = days.get(r.day);
    if (!d) days.set(r.day, (d = { day: r.day, bottles: 0, sales_rupees: 0, litres: 0, pure_alcohol_litres: 0, by_drink: {} }));
    d.bottles += r.bottles;
    d.sales_rupees += r.paise / 100;
    d.litres += r.litres;
    d.pure_alcohol_litres += r.alc;
    d.by_drink[r.category ?? 'OTHER'] = { bottles: r.bottles, sales_rupees: Math.round(r.paise / 100) };
  }
  const out = [...days.values()].map((d) => ({
    ...d,
    sales_rupees: Math.round(d.sales_rupees),
    sales_crore_rupees: Math.round(d.sales_rupees / 1e5) / 100,
    litres: Math.round(d.litres),
    pure_alcohol_litres: Math.round(d.pure_alcohol_litres),
  }));
  return {
    scope: district == null ? 'Tamil Nadu' : { district_id: district },
    from,
    to,
    note: 'Sales are worked out from falling shop stock read every 20 minutes, so they are a floor. A trading day runs 11 am to 11 am. Dry days have no rows.',
    days: out,
  };
}

/** Sales by district for one trading day (default: the last complete one). */
export function salesByDistrict(p: Params) {
  const w = salesWindow();
  const day = isDay(p.day) ? p.day : w.to;
  const rows = readDb()
    .prepare(
      `SELECT d.district_id, d.name AS district, SUM(f.units) AS bottles, SUM(f.revenue_paise) AS paise, SUM(f.shops) AS shop_skus
         FROM fact_sales f JOIN district d ON d.district_id = f.district_id
        WHERE f.day = ? GROUP BY f.district_id ORDER BY paise DESC`,
    )
    .all(day) as { district_id: number; district: string; bottles: number; paise: number }[];
  return {
    day,
    districts: rows.map((r) => ({ district_id: r.district_id, district: r.district, bottles: r.bottles, sales_rupees: Math.round(r.paise / 100) })),
  };
}

/** Best-selling bottlings over a window (default: the last 7 complete days). */
export function topProducts(p: Params) {
  const w = salesWindow();
  const to = isDay(p.to) && p.to < w.to ? p.to : w.to;
  const dflt = new Date(Date.parse(to + 'T00:00:00Z') - 6 * 86400000).toISOString().slice(0, 10);
  const from = isDay(p.from) && p.from >= w.from ? p.from : dflt;
  const limit = clamp(p.limit, 1, 200, 25);
  const rows = readDb()
    .prepare(
      `WITH top AS (
         SELECT f.sku_id, SUM(f.units) AS bottles, SUM(f.revenue_paise) AS paise
           FROM fact_sales f WHERE f.day BETWEEN ? AND ? AND (? IS NULL OR f.district_id = ?)
          GROUP BY f.sku_id ORDER BY ${p.by === 'bottles' ? 'bottles' : 'paise'} DESC LIMIT ?)
       SELECT t.*, v.product_name AS name, v.unit_name AS size, v.category, v.mrp
         FROM top t JOIN v_sku_full v ON v.sku_id = t.sku_id
        ORDER BY ${p.by === 'bottles' ? 't.bottles' : 't.paise'} DESC`,
    )
    .all(from, to, p.district_id ?? null, p.district_id ?? null, limit) as { sku_id: number; bottles: number; paise: number; name: string; size: string | null; category: string | null; mrp: number | null }[];
  return {
    from,
    to,
    ranked_by: p.by === 'bottles' ? 'bottles' : 'sales_rupees',
    products: rows.map((r) => ({ sku_id: r.sku_id, name: r.name, size: r.size, category: r.category, mrp_rupees: r.mrp, bottles: r.bottles, sales_rupees: Math.round(r.paise / 100) })),
  };
}

// ─────────────────────────── prices ───────────────────────────

export function index() {
  const d = priceIndex();
  if (!d) throw new ApiError(503, 'The price index has not been built yet');
  return {
    about:
      'What the same bottles cost each month, from TASMAC MRP lists. 10 Sep 2012 = 100. Every bottling on sale today is weighted by how much of it sells. TN consumer prices are MoSPI CPI for Tamil Nadu, rebased to the same start.',
    months: d.months.map((m, i) => ({
      month: m,
      tasmac_index: d.all[i],
      tn_consumer_prices: d.cpi_general[i],
      tn_pan_tobacco_intoxicants: d.cpi_pti[i],
      ...Object.fromEntries(Object.entries(d.cats).map(([k, v]) => [k.toLowerCase(), v[i]])),
    })),
    share_of_spending: d.weights,
    price_rises: d.steps.map((s) => ({ month: s.month, change: s.change, reported: s.note })),
    best_selling_quarter: { sku_id: d.quarter.sku_id, name: d.quarter.name },
    built: d.built,
  };
}

export function search(p: Params) {
  const q = (p.q ?? '').trim();
  if (!q) throw new ApiError(400, 'q is required');
  const path = { shop: 'shops', sku: 'catalogue', brand: 'brands', supplier: 'suppliers' } as const;
  return {
    q,
    results: Q.search(q.slice(0, 80)).map((h) => ({
      kind: h.kind === 'sku' ? 'product' : h.kind === 'supplier' ? 'maker' : h.kind,
      id: h.id,
      title: h.title,
      subtitle: h.subtitle,
      url: `${SITE}/${path[h.kind]}/${h.id}`,
    })),
  };
}

export function overview() {
  const t = Q.totals();
  const w = salesWindow();
  const last = salesDaily({ from: w.to, to: w.to }).days[0];
  return {
    shops_reporting_now: t.shops_reporting,
    shops_registered: t.shops_registered,
    bottles_in_shops_now: t.units,
    stock_value_rupees: rs(t.value_paise),
    bottlings_on_sale: t.skus_live,
    districts: t.districts,
    last_feed_report: t.reported_at,
    sales_window: w,
    last_complete_day: last ?? null,
  };
}

// ─────────────────────────── routing ───────────────────────────

/** Path (segments after /api/v1) → handler. */
export function route(seg: string[], p: Params): unknown {
  const [a, b, c] = seg;
  switch (a) {
    case undefined:
    case '':
      return {
        name: 'TASMAC Ledger API',
        about: 'Read-only open data on Tamil Nadu TASMAC liquor shops, prices and sales. English, JSON, rupees.',
        docs: DOCS,
        openapi: `${API_BASE}/openapi.json`,
        mcp: MCP_URL,
        data: `${REPO}/releases/latest`,
        endpoints: [
          '/overview', '/search?q=', '/products', '/products/{sku_id}', '/brands', '/brands/{brand_id}', '/makers',
          '/shops', '/shops?lat=&lon=', '/shops/{shop_no}', '/districts', '/sales/daily', '/sales/districts',
          '/sales/top-products', '/prices/index',
        ],
      };
    case 'overview':
      return overview();
    case 'search':
      return search(p);
    case 'products':
      return b ? productDetail(b) : products(p);
    case 'brands':
      return b ? brandDetail(b) : brands(p);
    case 'makers':
      return makers(p);
    case 'shops':
      return b ? shopDetail(b) : shops(p);
    case 'districts':
      return districts();
    case 'sales':
      if (b === 'daily') return salesDaily(p);
      if (b === 'districts') return salesByDistrict(p);
      if (b === 'top-products') return topProducts(p);
      break;
    case 'prices':
      if (b === 'index' && !c) return index();
      break;
  }
  throw new ApiError(404, 'No such endpoint. See /api/v1 for the list.');
}
