import { API_BASE, DOCS, REPO, SITE } from './public-api-urls';

/** OpenAPI 3.1 description of /api/v1. Served at /api/v1/openapi.json. */

const str = { type: 'string' } as const;
const int = { type: 'integer' } as const;
const num = { type: 'number' } as const;
const qp = (name: string, description: string, schema: object = str, required = false) => ({ name, in: 'query', required, description, schema });
const pp = (name: string, description: string) => ({ name, in: 'path', required: true, description, schema: int });
const page = [qp('limit', 'Rows to return, 1 to 500 (default 50)', int), qp('offset', 'Rows to skip (default 0)', int)];
const ok = (description: string) => ({
  '200': { description, content: { 'application/json': { schema: { type: 'object' } } } },
  '400': { $ref: '#/components/responses/Error' },
  '404': { $ref: '#/components/responses/Error' },
});

export const OPENAPI = {
  openapi: '3.1.0',
  info: {
    title: 'TASMAC Ledger API',
    version: '1.0.0',
    summary: 'Open data on Tamil Nadu TASMAC liquor shops, prices and sales.',
    description:
      'Read-only. Every price is the printed MRP in rupees. Stock is read from TASMAC\'s public feed every 20 minutes across about 4,800 shops; sales are worked out from falling stock, so they are a floor. A trading day runs 11 am to 11 am. No key is needed. Bulk files (CSV, Parquet, SQLite) are in the GitHub releases.',
    license: { name: 'MIT', identifier: 'MIT' },
    contact: { name: 'Reclaim Chennai', url: REPO },
  },
  externalDocs: { description: 'Guide and examples', url: DOCS },
  servers: [
    { url: API_BASE, description: 'Public API' },
    { url: `${SITE}/api/v1`, description: 'Same API on the site host' },
  ],
  tags: [
    { name: 'overview' }, { name: 'catalogue' }, { name: 'shops' }, { name: 'sales' }, { name: 'prices' },
  ],
  paths: {
    '/overview': { get: { tags: ['overview'], operationId: 'overview', summary: 'Shops reporting, stock on hand and the last complete trading day', responses: ok('Overview') } },
    '/search': {
      get: { tags: ['overview'], operationId: 'search', summary: 'Find shops, bottlings, brands and makers by name or number', parameters: [qp('q', 'Text or a shop number', str, true)], responses: ok('Matches') },
    },
    '/products': {
      get: {
        tags: ['catalogue'], operationId: 'listProducts', summary: 'Bottlings (one brand in one size) with current MRP and stock',
        parameters: [
          qp('q', 'Name or maker contains'), qp('category', 'BRANDY, WHISKY, RUM, VODKA, GIN, BEER, WINE or OTHER'),
          qp('brand_id', 'Only this brand', int), qp('maker_id', 'Only this maker', int),
          qp('in_stock', '1 for only bottlings in some shop now'),
          qp('sort', 'mrp, shops, bottles, value, product or size (default value of stock)'), qp('dir', 'asc or desc'), ...page,
        ],
        responses: ok('A page of bottlings'),
      },
    },
    '/products/{sku_id}': { get: { tags: ['catalogue', 'prices'], operationId: 'getProduct', summary: 'One bottling, with its full price history, the last 30 days of sales and stock by district', parameters: [pp('sku_id', 'Bottling ID')], responses: ok('Bottling') } },
    '/brands': { get: { tags: ['catalogue'], operationId: 'listBrands', summary: 'Brands with price range and reach', parameters: [qp('q', 'Name contains'), qp('category', 'Drink'), ...page], responses: ok('A page of brands') } },
    '/brands/{brand_id}': { get: { tags: ['catalogue'], operationId: 'getBrand', summary: 'One brand and every bottling of it', parameters: [pp('brand_id', 'Brand ID')], responses: ok('Brand') } },
    '/makers': { get: { tags: ['catalogue'], operationId: 'listMakers', summary: 'Distilleries, breweries and importers', parameters: [qp('q', 'Name or city contains')], responses: ok('Makers') } },
    '/shops': {
      get: {
        tags: ['shops'], operationId: 'listShops', summary: 'Shops, or the shops nearest a point when lat and lon are given',
        parameters: [qp('lat', 'Latitude, for nearest shops', num), qp('lon', 'Longitude, for nearest shops', num), qp('district_id', 'Only this district', int), qp('q', 'Address, taluk or shop number'), ...page],
        responses: ok('Shops'),
      },
    },
    '/shops/{shop_no}': { get: { tags: ['shops'], operationId: 'getShop', summary: 'One shop, its stock right now and its last 30 days of sales', parameters: [pp('shop_no', 'TASMAC shop number')], responses: ok('Shop') } },
    '/districts': { get: { tags: ['shops'], operationId: 'listDistricts', summary: 'The 38 districts, with shops and stock on hand', responses: ok('Districts') } },
    '/sales/daily': {
      get: {
        tags: ['sales'], operationId: 'salesDaily', summary: 'Sales per trading day, statewide or for one district, split by drink',
        parameters: [qp('from', 'First day, YYYY-MM-DD (earliest 2026-08-10)'), qp('to', 'Last day, YYYY-MM-DD'), qp('district_id', 'Only this district', int)],
        responses: ok('Days'),
      },
    },
    '/sales/districts': { get: { tags: ['sales'], operationId: 'salesByDistrict', summary: 'Sales by district for one day', parameters: [qp('day', 'YYYY-MM-DD (default the last complete day)')], responses: ok('Districts') } },
    '/sales/top-products': {
      get: {
        tags: ['sales'], operationId: 'topProducts', summary: 'Best sellers over a window (default the last 7 complete days)',
        parameters: [qp('from', 'YYYY-MM-DD'), qp('to', 'YYYY-MM-DD'), qp('district_id', 'Only this district', int), qp('by', 'sales_rupees (default) or bottles'), qp('limit', '1 to 200 (default 25)', int)],
        responses: ok('Ranked bottlings'),
      },
    },
    '/prices/index': { get: { tags: ['prices'], operationId: 'priceIndex', summary: 'The TASMAC price index, monthly since Sep 2012 (=100), with Tamil Nadu CPI and each drink', responses: ok('Index') } },
  },
  components: {
    responses: {
      Error: {
        description: 'Error',
        content: { 'application/json': { schema: { type: 'object', properties: { error: str }, required: ['error'] } } },
      },
    },
  },
};
