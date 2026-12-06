import type { BrandRow, DistrictRow, ShopRow, SkuRow } from './queries';
import { categoryName, clip, rupees, sizeText, tidy } from './seo';

/**
 * The words each page leads with in search results, and the same sentence shown
 * on the page itself, so the snippet Google quotes is one a reader can see.
 * Built from the live numbers. English only: crawlers read the English site, and
 * the Tamil interface keeps its own hand-written lede.
 *
 * Queries these answer, from Search Console (Jun to Dec 2026): "<brand> price in
 * chennai", "<brand> price in tamilnadu", "tasmac near me", "tasmac shop number
 * list", "<drink> brands in tamilnadu", "tasmac price list 2026", "tasmac elite
 * price list", "tasmac sales district wise".
 */

export interface PageText { title: string; description: string; lede: string; rest?: string }

const YEAR = () => new Date().getFullYear();
const n = (x: number) => Math.round(x).toLocaleString('en-IN');
/** Add the site name only while the title still fits a results line (~65 characters). */
const fit = (t: string) => (t.length <= 56 ? `${t} | TASMAC` : t);

export function skuText(
  s: SkuRow,
  o: { name: string; siblings: SkuRow[]; districts: { district: string; units: number }[]; firstPrice?: { mrp: number; observed_from: string } | null },
): PageText {
  const name = tidy(o.name);
  const size = sizeText(s.unit_name);
  const full = size ? `${name} ${size}` : name;
  const price = rupees(s.mrp);
  const where = s.shops_stocking
    ? `In stock at ${n(s.shops_stocking)} TASMAC shops in ${o.districts.length} districts today${o.districts[0] ? `, most in ${tidy(o.districts[0].district)}` : ''}.`
    : s.delisted ? 'No longer listed by TASMAC.' : 'Not in stock at any shop right now.';
  const others = o.siblings.filter((x) => x.sku_id !== s.sku_id && x.mrp);
  const sizes = others.length
    ? ` Other sizes ${others.slice(0, 4).map((x) => `${sizeText(x.unit_name)} ${rupees(x.mrp)}`).join(', ')}.`
    : '';
  const history = o.firstPrice && s.mrp && o.firstPrice.mrp !== s.mrp
    ? ` It was ${rupees(o.firstPrice.mrp)} in ${o.firstPrice.observed_from.slice(0, 4)}.`
    : '';
  const elite = s.is_premium ? ' Sold at TASMAC Elite shops.' : '';
  const lede = s.mrp
    ? `${full} costs ${price} (MRP) at TASMAC in Tamil Nadu, the same price in Chennai, Coimbatore, Madurai and every district. ${where}${sizes}${history}${elite}`
    : `${full} at TASMAC in Tamil Nadu. ${where}${sizes}`;
  return {
    title: fit(s.mrp ? `${full} price in Chennai, Tamil Nadu ${price}` : `${full}, TASMAC Tamil Nadu`),
    description: clip(`${lede} Maker ${tidy(s.supplier_name) || 'not published'}. Live stock from TASMAC's feed.`, 300),
    lede,
  };
}

export function brandText(b: BrandRow, o: { name: string; variants: SkuRow[] }): PageText {
  const name = tidy(o.name);
  const cat = categoryName(b.categories?.split(',')[0]);
  const priced = o.variants.filter((v) => v.mrp && !v.delisted);
  const list = priced.slice(0, 5).map((v) => `${sizeText(v.unit_name)} ${rupees(v.mrp)}`).join(', ');
  const range = b.min_mrp && b.max_mrp && b.min_mrp !== b.max_mrp ? `${rupees(b.min_mrp)} to ${rupees(b.max_mrp)}` : rupees(b.min_mrp);
  const lede = `${name} price at TASMAC in Tamil Nadu${list ? `, ${list}` : ''}. The MRP is the same in Chennai and every district. ${
    b.shops_stocking ? `Stocked at up to ${n(b.shops_stocking)} shops today.` : 'Not in stock right now.'
  } ${cat} made by ${tidy(b.supplier_name) || 'an unnamed maker'}.`;
  return {
    title: fit(range ? `${name} price in Chennai, Tamil Nadu ${range}` : `${name}, TASMAC Tamil Nadu`),
    description: clip(lede, 300),
    lede,
  };
}

export function shopText(s: ShopRow, o: { taluk: string; district: string }): PageText {
  const place = [tidy(o.taluk), tidy(o.district)].filter((x, i, a) => x && a.indexOf(x) === i).join(', ');
  const addr = s.address ? tidy(s.address.replace(/\s+/g, ' ')).replace(/[\s.,]+$/, '') : '';
  const stock = s.units
    ? `${n(s.units)} bottles of ${n(s.sku_count ?? 0)} bottlings in stock at the last count.`
    : 'No stock report from this shop at the last count.';
  const rest = `${stock} Stock is read from TASMAC every 20 minutes. See what it has, prices, and directions.`;
  const lede = `TASMAC shop number ${s.shop_no}${place ? ` in ${place}` : ''}${addr ? `, ${addr}` : ''}. ${rest}`;
  return {
    rest,
    title: `TASMAC shop ${s.shop_no}${place ? `, ${place}` : ''} | stock, prices, map`,
    description: clip(lede, 300),
    lede,
  };
}

export function districtText(d: DistrictRow, o: { name: string }): PageText {
  const name = tidy(o.name);
  const lede = `All ${n(d.shops_registered)} TASMAC shops in ${name} district with shop number, address, taluk and live stock. ${n(d.shops_reporting)} reported at the last count, holding ${n(d.units)} bottles. Open any shop to see its stock and a map.`;
  return {
    title: `TASMAC shops in ${name}, shop number list and stock`,
    description: clip(lede, 300),
    lede,
  };
}

export function typeText(category: string, o: { lines: number; skus: number; shops: number; min: number | null; cheapest: { product_name: string; unit_name: string | null; mrp: number }[] }): PageText {
  const c = categoryName(category);
  const lower = c.toLowerCase();
  const cheap = o.cheapest.slice(0, 3).map((x) => `${tidy(x.product_name)} ${sizeText(x.unit_name)} ${rupees(x.mrp)}`).join(', ');
  const lede = `${n(o.lines)} ${lower} brands and ${n(o.skus)} bottlings are sold at TASMAC in Tamil Nadu, from ${rupees(o.min)}. ${
    cheap ? `Cheapest full bottles ${cheap}. ` : ''
  }See the ${YEAR()} price list, best sellers, and which of the ${n(o.shops)} shops stock them.`;
  return {
    title: `${c} brands in Tamil Nadu with price list ${YEAR()} | TASMAC`,
    description: clip(lede, 300),
    lede,
  };
}

export function supplierText(o: { name: string; kind: string; city: string | null; lines: number; skus: number }): PageText {
  const name = tidy(o.name);
  const lede = `${name}${o.city ? ` of ${tidy(o.city)}` : ''} supplies TASMAC with ${n(o.lines)} brands in ${n(o.skus)} bottlings. Prices, stock across Tamil Nadu and daily sales.`;
  return {
    title: `${name}, TASMAC ${o.kind.toLowerCase()} brands and prices`,
    description: clip(lede, 300),
    lede,
  };
}
