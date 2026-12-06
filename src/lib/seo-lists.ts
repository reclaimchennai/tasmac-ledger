import type { Metadata } from 'next';
import { catalogueSummary, districts } from './queries';
import { categoryName, clip, rupees, seo, type Params } from './seo';

/**
 * Search text for the list pages. The filter in the URL (`c`, `q`) changes what
 * a list is about, so it stays in the title and the canonical; sort, direction
 * and the in-stock toggle only reorder the same rows, so they drop out.
 */

const YEAR = () => new Date().getFullYear();
const n = (x: number) => Math.round(x).toLocaleString('en-IN');
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
const shopCount = () => districts().reduce((a, d) => a + d.shops_registered, 0);

export function catalogueText(sp: Params) {
  const c = one(sp.c); const q = one(sp.q);
  const sum = catalogueSummary(c);
  const what = c ? `${categoryName(c).toLowerCase()} ` : '';
  if (q) {
    return {
      title: `${q} price in Tamil Nadu, TASMAC price list ${YEAR()}`,
      description: clip(`Every ${q} bottling sold at TASMAC with today's MRP and size, the same price in Chennai and every district. Stock across ${n(shopCount())} shops, updated every 20 minutes.`, 300),
      lede: `Today's TASMAC MRP for every ${q} bottling, the same in Chennai and every district of Tamil Nadu.`,
      noindex: false,
    };
  }
  const head = c ? `TASMAC ${categoryName(c).toLowerCase()} price list ${YEAR()}` : `TASMAC price list ${YEAR()}`;
  const lede = `Today's MRP for all ${n(sum.skus)} ${what}bottlings of ${n(sum.lines)} brands sold at TASMAC, from ${rupees(sum.min_mrp)}. The price is the same in Chennai, Coimbatore, Madurai and every district, and includes the imported brands sold at TASMAC Elite shops. Updated every 20 minutes from TASMAC's own feed.`;
  return {
    title: `${head}, today's ${what || 'liquor '}MRP in Tamil Nadu`,
    description: clip(lede, 300),
    lede,
    noindex: false,
  };
}

export function catalogueMeta(sp: Params): Metadata {
  const t = catalogueText(sp);
  const p = Number(one(sp.p) ?? 0) || 0;
  return seo({ ...t, path: '/catalogue', sp: p ? sp : { ...sp, p: undefined }, keep: ['c', 'q', 'p'] });
}

export function brandsText(sp: Params) {
  const c = one(sp.c);
  const sum = catalogueSummary(c);
  const drink = c ? categoryName(c) : 'Liquor';
  const lede = `All ${n(sum.lines)} ${c ? drink.toLowerCase() + ' ' : ''}brands sold at TASMAC in Tamil Nadu, with sizes, price range and how many shops stock each today. Prices from ${rupees(sum.min_mrp)}.`;
  return {
    title: c ? `${drink} brands in Tamil Nadu, TASMAC ${drink.toLowerCase()} list ${YEAR()}` : `TASMAC brands list ${YEAR()}, all liquor brands in Tamil Nadu`,
    description: clip(lede, 300),
    lede,
  };
}

export function brandsMeta(sp: Params): Metadata {
  const p = Number(one(sp.p) ?? 0) || 0;
  return seo({ ...brandsText(sp), path: '/brands', sp: p ? sp : { ...sp, p: undefined }, keep: ['c', 'q', 'p'] });
}

export function shopsText() {
  const total = shopCount();
  const lede = `Find the nearest TASMAC shop. All ${n(total)} TASMAC shops in Tamil Nadu on one map, with shop number, address and what is in stock now. Tap Locate me to see the shops near you, or search by area or shop number.`;
  return {
    title: `TASMAC near me, find the nearest TASMAC shop (${n(total)} shops)`,
    description: clip(lede, 300),
    lede,
  };
}

export function districtsText() {
  const lede = `TASMAC shops in all ${districts().length} districts of Tamil Nadu, with how many trade today, stock held and value. Open a district for its shop number list.`;
  return { title: 'TASMAC shops district wise, Tamil Nadu shop list', description: lede, lede };
}

export function suppliersText() {
  const lede = 'Every distillery, brewery and importer that supplies TASMAC, with its brands, bottlings, stock across Tamil Nadu and sales.';
  return { title: 'TASMAC suppliers, distilleries, breweries and importers', description: lede, lede };
}
