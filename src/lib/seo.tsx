import type { Metadata } from 'next';
import { SITE } from './public-api-urls';
import { pathFor, type Lang } from './i18n-shared';

/**
 * Search metadata.
 *
 * Search Console showed every page going out with the same title and
 * description and no canonical, so Google picked its own snippet and indexed
 * hundreds of sort and paging variants (`?s=mrp&d=asc`) as separate pages.
 * Each page now states what it is in the words people search with ("price in
 * Chennai", "shop near me", "brands in Tamil Nadu"), and names one canonical
 * URL that keeps only the query keys that change what the page is about.
 *
 * Copy here follows the site rule: no colons, no em dashes.
 */

export const SITE_NAME = 'TASMAC Ledger';

export type Params = Record<string, string | string[] | undefined>;

/** The canonical URL: the path plus only the `keep` keys, in a fixed order. */
export function canonicalUrl(path: string, sp: Params = {}, keep: string[] = []): string {
  const q = new URLSearchParams();
  for (const k of keep) {
    const v = sp[k];
    const s = (Array.isArray(v) ? v[0] : v)?.trim();
    if (s) q.set(k, k === 'q' ? s.toLowerCase() : s);
  }
  const qs = q.toString();
  return `${SITE}${path === '/' ? '/' : path}${qs ? `?${qs}` : ''}`;
}

export function seo(o: {
  title: string;
  description: string;
  path: string;
  sp?: Params;
  keep?: string[];
  /** The language this rendering is in; Tamil canonicals live under /ta/. */
  lang?: Lang;
  /** Thin or near-duplicate views: keep them out of the index, still follow links. */
  noindex?: boolean;
  type?: 'website' | 'article';
  /** A share card for this page (Open Graph and X), 1200 by 630. */
  image?: { url: string; alt: string };
}): Metadata {
  const lang = o.lang ?? 'en';
  const en = canonicalUrl(o.path, o.sp, o.keep);
  const ta = canonicalUrl(pathFor(o.path, 'ta'), o.sp, o.keep);
  const url = lang === 'ta' ? ta : en;
  const description = clip(o.description, 300);
  const md = (lang === 'ta' ? '/ta' : '') + (o.path === '/' ? '/index' : o.path) + '.md';
  return {
    title: { absolute: o.title },
    description,
    alternates: {
      canonical: url,
      // Each page names both language versions and English as the default (hreflang).
      languages: { 'en-IN': en, 'ta-IN': ta, 'x-default': en },
      types: { 'text/markdown': `${SITE}${md}` },
    },
    openGraph: {
      title: o.title,
      description,
      url,
      siteName: SITE_NAME,
      type: o.type ?? 'website',
      locale: lang === 'ta' ? 'ta_IN' : 'en_IN',
      alternateLocale: lang === 'ta' ? 'en_IN' : 'ta_IN',
      ...(o.image ? { images: [{ url: o.image.url, width: 1200, height: 630, alt: o.image.alt, type: 'image/png' }] } : {}),
    },
    twitter: o.image
      ? { card: 'summary_large_image', title: o.title, description, images: [o.image.url] }
      : { card: 'summary', title: o.title, description },
    robots: o.noindex ? { index: false, follow: true } : undefined,
  };
}

/** Shorten at a word boundary. */
export function clip(s: string, n: number): string {
  if (s.length <= n) return s;
  const cut = s.slice(0, n - 1);
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), n - 20)).replace(/[ ,.]+$/, '') + '…';
}

/** "₹1,050", for titles and descriptions. */
export function rupees(n: number | null | undefined): string {
  return n == null ? '' : '₹' + Math.round(n).toLocaleString('en-IN');
}

/** Title case for names the feed publishes in capitals. */
export function tidy(s: string | null | undefined): string {
  if (!s) return '';
  if (s !== s.toUpperCase()) return s.trim();
  return s.toLowerCase().replace(/(^|[\s(/&-])([a-z])/g, (_, a, b) => a + b.toUpperCase()).trim();
}

/** An address from the feed, on one line and without colons ("No:93/9" becomes "No.93/9"), for search text. */
export function plainAddress(a: string | null | undefined): string {
  if (!a) return '';
  return tidy(a.replace(/\s+/g, ' ')).replace(/\b(No|Door No|S\.?No)\s*:\s*/gi, '$1.').replace(/\s*:\s*/g, ' ').replace(/[\s.,]+$/, '');
}

/** A size label that never prints the em dash `size()` uses for unknown. */
export function sizeText(unit: string | null | undefined): string {
  return unit ? unit.replace(/\s+/g, '').replace(/ML$/i, 'ml') : '';
}

export const CATEGORY_EN: Record<string, string> = {
  BEER: 'Beer', BRANDY: 'Brandy', WHISKY: 'Whisky', RUM: 'Rum', VODKA: 'Vodka',
  GIN: 'Gin', WINE: 'Wine', OTHER: 'Other liquor', TEQUILA: 'Tequila', LIQUEUR: 'Liqueur',
};
export const CATEGORY_TA: Record<string, string> = {
  BEER: 'பீர்', BRANDY: 'பிராந்தி', WHISKY: 'விஸ்கி', RUM: 'ரம்', VODKA: 'ஓட்கா',
  GIN: 'ஜின்', WINE: 'ஒயின்', OTHER: 'மற்ற மதுபானம்',
};
export function categoryName(c: string | null | undefined, lang: Lang = 'en'): string {
  if (lang === 'ta') return (c && CATEGORY_TA[c]) || 'மதுபானம்';
  if (!c) return 'Liquor';
  return CATEGORY_EN[c] ?? tidy(c);
}

// ─────────────────────────── structured data ───────────────────────────

const TASMAC_ORG = {
  '@type': 'Organization',
  name: 'TASMAC',
  legalName: 'Tamil Nadu State Marketing Corporation Limited',
  url: 'https://www.tasmac.co.in/',
};

export const PUBLISHER = {
  '@type': 'Organization',
  '@id': `${SITE}/#publisher`,
  name: 'Reclaim Chennai',
  url: 'https://reclaimchennai.city',
};

/** schema.org Dataset, so dataset search and agents find the open data. */
export const DATASET = {
  '@type': 'Dataset',
  '@id': `${SITE}/#dataset`,
  name: 'TASMAC Ledger',
  description:
    "Stock, prices and sales of Tamil Nadu's state liquor retailer TASMAC. Every shop's stock read from TASMAC's public feed every 20 minutes since Aug 2026, daily sales worked out from falling stock, and every TASMAC MRP list since 2012 with a monthly price index.",
  url: `${SITE}/`,
  sameAs: 'https://github.com/reclaimchennai/tasmac-ledger',
  license: 'https://opensource.org/licenses/MIT',
  isAccessibleForFree: true,
  creator: PUBLISHER,
  spatialCoverage: { '@type': 'Place', name: 'Tamil Nadu, India' },
  temporalCoverage: '2012-09-10/..',
  inLanguage: ['en', 'ta'],
  keywords: ['TASMAC', 'Tamil Nadu', 'liquor', 'MRP', 'price list', 'shops', 'sales', 'open data'],
  distribution: [
    { '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: 'https://github.com/reclaimchennai/tasmac-ledger/releases/latest' },
    { '@type': 'DataDownload', encodingFormat: 'application/vnd.apache.parquet', contentUrl: 'https://github.com/reclaimchennai/tasmac-ledger/releases/latest' },
    { '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: 'https://api.reclaim.city/tasmac/v1/openapi.json' },
  ],
};

export const WEBSITE = {
  '@type': 'WebSite',
  '@id': `${SITE}/#website`,
  name: SITE_NAME,
  alternateName: ['TASMAC price list', 'TASMAC shops', 'TASMAC stock'],
  url: `${SITE}/`,
  inLanguage: ['en', 'ta'],
  publisher: PUBLISHER,
  potentialAction: {
    '@type': 'SearchAction',
    target: { '@type': 'EntryPoint', urlTemplate: `${SITE}/catalogue?q={search_term_string}` },
    'query-input': 'required name=search_term_string',
  },
};

export function breadcrumbLd(items: { name: string; path?: string }[]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: [{ name: SITE_NAME, path: '/' }, ...items].map((it, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: it.name,
      ...(it.path ? { item: SITE + (it.path === '/' ? '/' : it.path) } : {}),
    })),
  };
}

/**
 * Share cards drawn per bottling and per brand (src/app/og), also used as the
 * Product image. The URL carries no date, so search engines keep one image per
 * product; the route itself is cached for a few hours.
 */
export const skuImage = (skuId: number) => `${SITE}/og/sku/${skuId}.png`;
export const brandImage = (lineId: number) => `${SITE}/og/brand/${lineId}.png`;

/**
 * This is open data about products sold in TASMAC's shops, not a shop. Google
 * keeps "merchant listings" for pages where people can buy, and treats a plain
 * `Offer` as one, then asks for a returns policy and shipping. So a price here is
 * an `AggregateOffer` (one MRP, offered by the shops that stock it), which Google
 * reads as a product snippet. Ratings and reviews are left out because we have none.
 *
 * Google also rejects a Product with no offer, review or rating, so a listing
 * that TASMAC has not priced yet gets no Product node until its MRP appears.
 */

/** Google flags long brand names. It publishes no limit; 70 is Merchant Center's. */
function brandName(name: string): string {
  if (name.length <= 70) return name;
  return name.slice(0, 71).replace(/\s+\S*$/, '');
}

export function productLd(p: {
  path: string; name: string; brand: string; category: string; size?: string;
  mrp: number | null; shops: number; maker?: string | null; description: string; sku: number; image: string;
}) {
  if (!p.mrp) return null;
  return {
    '@type': 'Product',
    '@id': `${SITE}${p.path}#product`,
    name: p.size ? `${p.name} ${p.size}` : p.name,
    description: p.description,
    sku: String(p.sku),
    image: p.image,
    brand: { '@type': 'Brand', name: brandName(p.brand) },
    category: p.category,
    ...(p.size ? { size: p.size } : {}),
    ...(p.maker ? { manufacturer: { '@type': 'Organization', name: p.maker } } : {}),
    url: SITE + p.path,
    offers: {
      '@type': 'AggregateOffer',
      lowPrice: p.mrp,
      highPrice: p.mrp,
      priceCurrency: 'INR',
      ...(p.shops > 0 ? { offerCount: p.shops } : {}),
      availability: p.shops > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      url: SITE + p.path,
      seller: TASMAC_ORG,
      areaServed: { '@type': 'State', name: 'Tamil Nadu' },
    },
  };
}

export function productGroupLd(p: {
  path: string; name: string; category: string; maker?: string | null; description: string; image: string;
  low: number | null; high: number | null; variants: { path: string; name: string; size?: string; mrp: number | null; inStock: boolean }[];
}) {
  if (!p.low) return null;
  return {
    '@type': 'Product',
    '@id': `${SITE}${p.path}#product`,
    name: p.name,
    description: p.description,
    image: p.image,
    brand: { '@type': 'Brand', name: brandName(p.name) },
    category: p.category,
    ...(p.maker ? { manufacturer: { '@type': 'Organization', name: p.maker } } : {}),
    url: SITE + p.path,
    offers: {
      '@type': 'AggregateOffer',
      lowPrice: p.low,
      highPrice: p.high ?? p.low,
      priceCurrency: 'INR',
      offerCount: p.variants.length,
      seller: TASMAC_ORG,
      areaServed: { '@type': 'State', name: 'Tamil Nadu' },
    },
  };
}

export function liquorStoreLd(s: {
  path: string; shopNo: number; address: string | null; taluk: string | null; district: string | null;
  lat: number | null; lon: number | null; description: string;
  /** Dry days ahead (YYYY-MM-DD): the shop is shut all day, which Google reads as opens = closes = 00:00. */
  closedOn?: string[];
  /** Daily hours, when the shop trades. Left out for shops shut by order. */
  hours?: { opens: string; closes: string };
}) {
  return {
    '@type': 'LiquorStore',
    '@id': `${SITE}${s.path}#shop`,
    name: `TASMAC shop ${s.shopNo}`,
    description: s.description,
    url: SITE + s.path,
    parentOrganization: TASMAC_ORG,
    address: {
      '@type': 'PostalAddress',
      ...(s.address ? { streetAddress: tidy(s.address) } : {}),
      ...(s.taluk ? { addressLocality: tidy(s.taluk) } : {}),
      ...(s.district ? { addressRegion: `${tidy(s.district)}, Tamil Nadu` } : { addressRegion: 'Tamil Nadu' }),
      addressCountry: 'IN',
    },
    ...(s.lat && s.lon ? { geo: { '@type': 'GeoCoordinates', latitude: s.lat, longitude: s.lon } } : {}),
    ...(s.lat && s.lon ? { hasMap: `https://www.google.com/maps/search/?api=1&query=${s.lat},${s.lon}` } : {}),
    ...(s.hours
      ? {
          openingHoursSpecification: {
            '@type': 'OpeningHoursSpecification',
            dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
            opens: s.hours.opens,
            closes: s.hours.closes,
          },
        }
      : {}),
    ...(s.closedOn?.length
      ? { specialOpeningHoursSpecification: s.closedOn.map((d) => ({ '@type': 'OpeningHoursSpecification', validFrom: d, validThrough: d, opens: '00:00', closes: '00:00' })) }
      : {}),
  };
}

export function itemListLd(name: string, items: { name: string; path: string }[]) {
  return {
    '@type': 'ItemList',
    name,
    numberOfItems: items.length,
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, url: SITE + it.path })),
  };
}

/** Questions and answers shown on the page, as schema.org FAQPage. */
export function faqLd(path: string, items: { q: string; a: string }[]) {
  return {
    '@type': 'FAQPage',
    '@id': `${SITE}${path}#faq`,
    mainEntity: items.map((it) => ({
      '@type': 'Question',
      name: it.q,
      acceptedAnswer: { '@type': 'Answer', text: it.a },
    })),
  };
}

/** One `<script type="application/ld+json">` holding a graph of nodes. */
export function JsonLd({ nodes }: { nodes: (object | null)[] }) {
  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes.filter(Boolean) }).replace(/</g, '\\u003c');
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
