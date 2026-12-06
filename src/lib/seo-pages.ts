import type { BrandRow, DistrictRow, ShopRow, SkuRow } from './queries';
import type { Lang } from './i18n-shared';
import { categoryName, clip, rupees, sizeText, tidy } from './seo';

/**
 * The words each page leads with in search results, and the same sentence shown
 * on the page itself, so the snippet Google quotes is one a reader can see.
 * Built from the live numbers, in English and in Tamil (the Tamil pages live
 * under /ta/ so they can be indexed on their own).
 *
 * Queries these answer, from Search Console (Jun to Dec 2026): "<brand> price in
 * chennai", "<brand> price in tamilnadu", "tasmac near me", "tasmac shop number
 * list", "<drink> brands in tamilnadu", "tasmac price list 2026", "tasmac elite
 * price list", "tasmac sales district wise". Tamil readers search "டாஸ்மாக்".
 *
 * Copy rule for the site: no colons, no em dashes.
 */

export interface PageText { title: string; description: string; lede: string; rest?: string }

const YEAR = () => new Date().getFullYear();
const n = (x: number) => Math.round(x).toLocaleString('en-IN');
/** Add the site name only while the title still fits a results line (~65 characters). */
const fit = (t: string, lang: Lang = 'en') => (t.length <= 56 ? `${t} | ${lang === 'ta' ? 'டாஸ்மாக்' : 'TASMAC'}` : t);

export function skuText(
  s: SkuRow,
  o: { name: string; siblings: SkuRow[]; districts: { district: string; units: number }[]; firstPrice?: { mrp: number; observed_from: string } | null; lang?: Lang; topDistrict?: string },
): PageText {
  const lang = o.lang ?? 'en';
  const name = tidy(o.name);
  const size = sizeText(s.unit_name);
  const full = size ? `${name} ${size}` : name;
  const price = rupees(s.mrp);
  const others = o.siblings.filter((x) => x.sku_id !== s.sku_id && x.mrp).slice(0, 4)
    .map((x) => `${sizeText(x.unit_name)} ${rupees(x.mrp)}`).join(', ');
  const top = o.topDistrict ?? (o.districts[0] ? tidy(o.districts[0].district) : '');
  const changed = o.firstPrice && s.mrp && o.firstPrice.mrp !== s.mrp ? o.firstPrice : null;

  if (lang === 'ta') {
    const where = s.shops_stocking
      ? `இன்று ${o.districts.length} மாவட்டங்களில் ${n(s.shops_stocking)} டாஸ்மாக் கடைகளில் இருப்பில் உள்ளது${top ? `, அதிகம் ${top} மாவட்டத்தில்` : ''}.`
      : s.delisted ? 'டாஸ்மாக் பட்டியலில் இப்போது இல்லை.' : 'இப்போது எந்தக் கடையிலும் இருப்பில் இல்லை.';
    const lede = s.mrp
      ? `${full} டாஸ்மாக் விலை (MRP) ${price}. சென்னை, கோயம்புத்தூர், மதுரை உட்பட தமிழ்நாட்டின் எல்லா மாவட்டங்களிலும் இதே விலை. ${where}${others ? ` மற்ற அளவுகள் ${others}.` : ''}${changed ? ` ${changed.observed_from.slice(0, 4)} இல் ${rupees(changed.mrp)}.` : ''}${s.is_premium ? ' டாஸ்மாக் எலைட் கடைகளில் கிடைக்கும்.' : ''}`
      : `${full}, தமிழ்நாடு டாஸ்மாக். ${where}`;
    return {
      title: fit(s.mrp ? `${full} விலை ${price}, சென்னை, தமிழ்நாடு` : `${full}, தமிழ்நாடு டாஸ்மாக்`, lang),
      description: clip(lede, 300),
      lede,
    };
  }

  const where = s.shops_stocking
    ? `In stock at ${n(s.shops_stocking)} TASMAC shops in ${o.districts.length} districts today${top ? `, most in ${top}` : ''}.`
    : s.delisted ? 'No longer listed by TASMAC.' : 'Not in stock at any shop right now.';
  const lede = s.mrp
    ? `${full} costs ${price} (MRP) at TASMAC in Tamil Nadu, the same price in Chennai, Coimbatore, Madurai and every district. ${where}${others ? ` Other sizes ${others}.` : ''}${changed ? ` It was ${rupees(changed.mrp)} in ${changed.observed_from.slice(0, 4)}.` : ''}${s.is_premium ? ' Sold at TASMAC Elite shops.' : ''}`
    : `${full} at TASMAC in Tamil Nadu. ${where}${others ? ` Other sizes ${others}.` : ''}`;
  return {
    title: fit(s.mrp ? `${full} price in Chennai, Tamil Nadu ${price}` : `${full}, TASMAC Tamil Nadu`),
    description: clip(`${lede} Maker ${tidy(s.supplier_name) || 'not published'}. Live stock from TASMAC's feed.`, 300),
    lede,
  };
}

export function brandText(b: BrandRow, o: { name: string; variants: SkuRow[]; lang?: Lang }): PageText {
  const lang = o.lang ?? 'en';
  const name = tidy(o.name);
  const priced = o.variants.filter((v) => v.mrp && !v.delisted);
  const list = priced.slice(0, 5).map((v) => `${sizeText(v.unit_name)} ${rupees(v.mrp)}`).join(', ');
  const ranged = b.min_mrp && b.max_mrp && b.min_mrp !== b.max_mrp;

  if (lang === 'ta') {
    const range = ranged ? `${rupees(b.min_mrp)} முதல் ${rupees(b.max_mrp)} வரை` : rupees(b.min_mrp);
    const lede = `${name} டாஸ்மாக் விலை${list ? `, ${list}` : ''}. சென்னை உட்பட எல்லா மாவட்டங்களிலும் இதே MRP. ${
      b.shops_stocking ? `இன்று ${n(b.shops_stocking)} கடைகள் வரை இருப்பில் உள்ளது.` : 'இப்போது இருப்பில் இல்லை.'
    } ${categoryName(b.categories?.split(',')[0], 'ta')}, தயாரிப்பு ${tidy(b.supplier_name) || 'வெளியிடப்படவில்லை'}.`;
    return {
      title: fit(range ? `${name} விலை ${range}, தமிழ்நாடு` : `${name}, தமிழ்நாடு டாஸ்மாக்`, lang),
      description: clip(lede, 300),
      lede,
    };
  }

  const range = ranged ? `${rupees(b.min_mrp)} to ${rupees(b.max_mrp)}` : rupees(b.min_mrp);
  const lede = `${name} price at TASMAC in Tamil Nadu${list ? `, ${list}` : ''}. The MRP is the same in Chennai and every district. ${
    b.shops_stocking ? `Stocked at up to ${n(b.shops_stocking)} shops today.` : 'Not in stock right now.'
  } ${categoryName(b.categories?.split(',')[0])} made by ${tidy(b.supplier_name) || 'an unnamed maker'}.`;
  return {
    title: fit(range ? `${name} price in Chennai, Tamil Nadu ${range}` : `${name}, TASMAC Tamil Nadu`),
    description: clip(lede, 300),
    lede,
  };
}

export function shopText(s: ShopRow, o: { taluk: string; district: string; lang?: Lang }): PageText {
  const lang = o.lang ?? 'en';
  const place = [tidy(o.taluk), tidy(o.district)].filter((x, i, a) => x && a.indexOf(x) === i).join(', ');
  const addr = s.address ? tidy(s.address.replace(/\s+/g, ' ')).replace(/[\s.,]+$/, '') : '';

  if (lang === 'ta') {
    const stock = s.units
      ? `கடைசி கணக்கெடுப்பில் ${n(s.sku_count ?? 0)} வகைகளில் ${n(s.units)} பாட்டில்கள் இருப்பில் இருந்தன.`
      : 'கடைசி கணக்கெடுப்பில் இந்தக் கடையிலிருந்து இருப்புத் தகவல் இல்லை.';
    const rest = `${stock} ஒவ்வொரு 20 நிமிடமும் டாஸ்மாக் தரவிலிருந்து படிக்கப்படுகிறது. இருப்பு, விலை, வழி பார்க்கலாம்.`;
    const lede = `டாஸ்மாக் கடை எண் ${s.shop_no}${place ? `, ${place}` : ''}${addr ? `, ${addr}` : ''}. ${rest}`;
    return { rest, title: `டாஸ்மாக் கடை எண் ${s.shop_no}${place ? `, ${place}` : ''} | இருப்பு, விலை, வரைபடம்`, description: clip(lede, 300), lede };
  }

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

export function districtText(d: DistrictRow, o: { name: string; lang?: Lang }): PageText {
  const name = tidy(o.name);
  if (o.lang === 'ta') {
    const lede = `${name} மாவட்டத்தின் ${n(d.shops_registered)} டாஸ்மாக் கடைகளும், கடை எண், முகவரி, வட்டம், நேரடி இருப்புடன். கடைசி கணக்கெடுப்பில் ${n(d.shops_reporting)} கடைகள் ${n(d.units)} பாட்டில்களுடன். எந்தக் கடையையும் திறந்து இருப்பையும் வரைபடத்தையும் பார்க்கலாம்.`;
    return { title: `${name} டாஸ்மாக் கடைகள், கடை எண் பட்டியல், இருப்பு`, description: clip(lede, 300), lede };
  }
  const lede = `All ${n(d.shops_registered)} TASMAC shops in ${name} district with shop number, address, taluk and live stock. ${n(d.shops_reporting)} reported at the last count, holding ${n(d.units)} bottles. Open any shop to see its stock and a map.`;
  return {
    title: `TASMAC shops in ${name}, shop number list and stock`,
    description: clip(lede, 300),
    lede,
  };
}

export function typeText(category: string, o: { lines: number; skus: number; shops: number; min: number | null; cheapest: { product_name: string; unit_name: string | null; mrp: number }[]; lang?: Lang }): PageText {
  const cheap = o.cheapest.slice(0, 3).map((x) => `${tidy(x.product_name)} ${sizeText(x.unit_name)} ${rupees(x.mrp)}`).join(', ');
  if (o.lang === 'ta') {
    const c = categoryName(category, 'ta');
    const lede = `தமிழ்நாடு டாஸ்மாக்கில் ${n(o.lines)} ${c} பிராண்டுகள், ${n(o.skus)} வகைகள், ${rupees(o.min)} முதல். ${
      cheap ? `மலிவான முழு பாட்டில்கள் ${cheap}. ` : ''
    }${YEAR()} விலைப் பட்டியல், அதிகம் விற்பவை, எந்தக் கடைகளில் கிடைக்கும் என்பதைப் பார்க்கலாம்.`;
    return { title: `தமிழ்நாட்டில் ${c} பிராண்டுகள், விலைப் பட்டியல் ${YEAR()} | டாஸ்மாக்`, description: clip(lede, 300), lede };
  }
  const c = categoryName(category);
  const lower = c.toLowerCase();
  const lede = `${n(o.lines)} ${lower} brands and ${n(o.skus)} bottlings are sold at TASMAC in Tamil Nadu, from ${rupees(o.min)}. ${
    cheap ? `Cheapest full bottles ${cheap}. ` : ''
  }See the ${YEAR()} price list, best sellers, and which of the ${n(o.shops)} shops stock them.`;
  return {
    title: `${c} brands in Tamil Nadu with price list ${YEAR()} | TASMAC`,
    description: clip(lede, 300),
    lede,
  };
}

export function supplierText(o: { name: string; kind: string; city: string | null; lines: number; skus: number; lang?: Lang }): PageText {
  const name = tidy(o.name);
  if (o.lang === 'ta') {
    const lede = `${name}${o.city ? `, ${tidy(o.city)}` : ''}, டாஸ்மாக்கிற்கு ${n(o.lines)} பிராண்டுகளில் ${n(o.skus)} வகைகளை வழங்குகிறது. விலை, தமிழ்நாடு முழுவதும் இருப்பு, தினசரி விற்பனை.`;
    return { title: `${name}, டாஸ்மாக் பிராண்டுகளும் விலையும்`, description: clip(lede, 300), lede };
  }
  const lede = `${name}${o.city ? ` of ${tidy(o.city)}` : ''} supplies TASMAC with ${n(o.lines)} brands in ${n(o.skus)} bottlings. Prices, stock across Tamil Nadu and daily sales.`;
  return {
    title: `${name}, TASMAC ${o.kind.toLowerCase()} brands and prices`,
    description: clip(lede, 300),
    lede,
  };
}
