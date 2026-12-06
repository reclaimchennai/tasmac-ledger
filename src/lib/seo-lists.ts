import type { Metadata } from 'next';
import type { Lang } from './i18n-shared';
import { catalogueSummary, districts, eliteSummary } from './queries';
import { categoryName, clip, rupees, seo, type Params } from './seo';

/**
 * Search text for the list pages, in English and Tamil. The filter in the URL
 * (`c`, `q`) changes what a list is about, so it stays in the title and the
 * canonical; sort, direction and the in-stock toggle only reorder the same rows,
 * so they drop out. Copy rule: no colons, no em dashes.
 */

const YEAR = () => new Date().getFullYear();
const n = (x: number) => Math.round(x).toLocaleString('en-IN');
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
const shopCount = () => districts().reduce((a, d) => a + d.shops_registered, 0);
const pageOf = (sp: Params) => Number(one(sp.p) ?? 0) || 0;

export function catalogueText(sp: Params, lang: Lang = 'en') {
  const c = one(sp.c); const q = one(sp.q);
  const sum = catalogueSummary(c);
  if (lang === 'ta') {
    if (q) {
      const lede = `${q} வகைகள் அனைத்தின் இன்றைய டாஸ்மாக் விலை (MRP), சென்னை உட்பட தமிழ்நாட்டின் எல்லா மாவட்டங்களிலும் ஒரே விலை.`;
      return { title: `${q} விலை, தமிழ்நாடு டாஸ்மாக் விலைப் பட்டியல் ${YEAR()}`, description: lede, lede, h1: `${q} விலை` };
    }
    const what = c ? `${categoryName(c, 'ta')} ` : '';
    const lede = `டாஸ்மாக்கில் விற்கப்படும் ${n(sum.lines)} பிராண்டுகளின் ${n(sum.skus)} ${what}வகைகளுக்கும் இன்றைய MRP, ${rupees(sum.min_mrp)} முதல். சென்னை, கோயம்புத்தூர், மதுரை உட்பட எல்லா மாவட்டங்களிலும் ஒரே விலை. எலைட் கடைகளின் இறக்குமதி பிராண்டுகளும் உண்டு. ஒவ்வொரு 20 நிமிடமும் புதுப்பிக்கப்படுகிறது.`;
    const h1 = `டாஸ்மாக் ${what}விலைப் பட்டியல் ${YEAR()}`;
    return { title: `${h1}, இன்றைய மதுபான விலை`, description: clip(lede, 300), lede, h1 };
  }
  if (q) {
    return {
      title: `${q} price in Tamil Nadu, TASMAC price list ${YEAR()}`,
      description: clip(`Every ${q} bottling sold at TASMAC with today's MRP and size, the same price in Chennai and every district. Stock across ${n(shopCount())} shops, updated every 20 minutes.`, 300),
      lede: `Today's TASMAC MRP for every ${q} bottling, the same in Chennai and every district of Tamil Nadu.`,
      h1: `${q} price in Tamil Nadu`,
    };
  }
  const what = c ? `${categoryName(c).toLowerCase()} ` : '';
  const h1 = c ? `TASMAC ${categoryName(c).toLowerCase()} price list ${YEAR()}` : `TASMAC price list ${YEAR()}`;
  const lede = `Today's MRP for all ${n(sum.skus)} ${what}bottlings of ${n(sum.lines)} brands sold at TASMAC, from ${rupees(sum.min_mrp)}. The price is the same in Chennai, Coimbatore, Madurai and every district, and includes the imported brands sold at TASMAC Elite shops. Updated every 20 minutes from TASMAC's own feed.`;
  return { title: `${h1}, today's ${what || 'liquor '}MRP in Tamil Nadu`, description: clip(lede, 300), lede, h1 };
}

export function catalogueMeta(sp: Params, lang: Lang): Metadata {
  return seo({ ...catalogueText(sp, lang), lang, path: '/catalogue', sp: pageOf(sp) ? sp : { ...sp, p: undefined }, keep: ['c', 'q', 'p'] });
}

export function brandsText(sp: Params, lang: Lang = 'en') {
  const c = one(sp.c);
  const sum = catalogueSummary(c);
  if (lang === 'ta') {
    const drink = c ? categoryName(c, 'ta') : 'மதுபான';
    const lede = `தமிழ்நாடு டாஸ்மாக்கில் விற்கப்படும் ${n(sum.lines)} ${c ? drink + ' ' : ''}பிராண்டுகளும், அளவுகள், விலை வரம்பு, இன்று எத்தனை கடைகளில் இருப்பு என்பதுடன். ${rupees(sum.min_mrp)} முதல்.`;
    const h1 = c ? `தமிழ்நாட்டில் ${drink} பிராண்டுகள்` : `டாஸ்மாக் பிராண்டுகள் பட்டியல் ${YEAR()}`;
    return { title: c ? `${h1}, டாஸ்மாக் பட்டியல் ${YEAR()}` : `${h1}, தமிழ்நாட்டின் எல்லா மதுபான பிராண்டுகளும்`, description: clip(lede, 300), lede, h1 };
  }
  const drink = c ? categoryName(c) : 'Liquor';
  const lede = `All ${n(sum.lines)} ${c ? drink.toLowerCase() + ' ' : ''}brands sold at TASMAC in Tamil Nadu, with sizes, price range and how many shops stock each today. Prices from ${rupees(sum.min_mrp)}.`;
  const h1 = c ? `${drink} brands in Tamil Nadu` : `TASMAC brands list ${YEAR()}`;
  return {
    title: c ? `${h1}, TASMAC ${drink.toLowerCase()} list ${YEAR()}` : `${h1}, all liquor brands in Tamil Nadu`,
    description: clip(lede, 300),
    lede,
    h1,
  };
}

export function brandsMeta(sp: Params, lang: Lang): Metadata {
  return seo({ ...brandsText(sp, lang), lang, path: '/brands', sp: pageOf(sp) ? sp : { ...sp, p: undefined }, keep: ['c', 'q', 'p'] });
}

export function shopsText(lang: Lang = 'en') {
  const total = shopCount();
  if (lang === 'ta') {
    const lede = `அருகிலுள்ள டாஸ்மாக் கடையைக் கண்டுபிடியுங்கள். தமிழ்நாட்டின் ${n(total)} டாஸ்மாக் கடைகளும் ஒரே வரைபடத்தில், கடை எண், முகவரி, இப்போதைய இருப்புடன். உங்கள் அருகிலுள்ள கடைகளைப் பார்க்க "என் இடம்" பொத்தானைத் தட்டுங்கள், அல்லது பகுதி அல்லது கடை எண்ணால் தேடுங்கள்.`;
    return { title: `அருகிலுள்ள டாஸ்மாக் கடை, ${n(total)} கடைகள் வரைபடத்தில்`, description: clip(lede, 300), lede, h1: 'அருகிலுள்ள டாஸ்மாக் கடைகள்' };
  }
  const lede = `Find the nearest TASMAC shop. All ${n(total)} TASMAC shops in Tamil Nadu on one map, with shop number, address and what is in stock now. Tap Locate me to see the shops near you, or search by area or shop number.`;
  return { title: `TASMAC near me, find the nearest TASMAC shop (${n(total)} shops)`, description: clip(lede, 300), lede, h1: 'TASMAC shops near me' };
}

export function districtsText(lang: Lang = 'en') {
  if (lang === 'ta') {
    const lede = `தமிழ்நாட்டின் ${districts().length} மாவட்டங்களிலும் உள்ள டாஸ்மாக் கடைகள், இன்று எத்தனை விற்பனையில், இருப்பு, மதிப்புடன். ஒரு மாவட்டத்தைத் திறந்தால் கடை எண் பட்டியல் கிடைக்கும்.`;
    return { title: 'மாவட்ட வாரியாக டாஸ்மாக் கடைகள், தமிழ்நாடு கடைப் பட்டியல்', description: lede, lede };
  }
  const lede = `TASMAC shops in all ${districts().length} districts of Tamil Nadu, with how many trade today, stock held and value. Open a district for its shop number list.`;
  return { title: 'TASMAC shops district wise, Tamil Nadu shop list', description: lede, lede };
}

export function suppliersText(lang: Lang = 'en') {
  if (lang === 'ta') {
    const lede = 'டாஸ்மாக்கிற்கு மதுபானம் வழங்கும் ஒவ்வொரு ஆலையும், பீர் ஆலையும், இறக்குமதியாளரும், அவர்களின் பிராண்டுகள், வகைகள், தமிழ்நாடு முழுவதும் இருப்பு, விற்பனையுடன்.';
    return { title: 'டாஸ்மாக் வழங்குநர்கள், மதுபான ஆலைகள், இறக்குமதியாளர்கள்', description: lede, lede };
  }
  const lede = 'Every distillery, brewery and importer that supplies TASMAC, with its brands, bottlings, stock across Tamil Nadu and sales.';
  return { title: 'TASMAC suppliers, distilleries, breweries and importers', description: lede, lede };
}

export function eliteText(lang: Lang = 'en') {
  const e = eliteSummary();
  if (lang === 'ta') {
    const h1 = `டாஸ்மாக் எலைட் விலைப் பட்டியல் ${YEAR()}`;
    const lede = `டாஸ்மாக் எலைட் கடைகளில் விற்கப்படும் இறக்குமதி மற்றும் பிரீமியம் மதுபானங்களின் ${n(e.skus)} வகைகளுக்கும் இன்றைய MRP, ${rupees(e.min_mrp)} முதல். தமிழ்நாட்டின் ${n(e.shops)} எலைட் கடைகளில் எத்தனை கடைகளில் இருப்பு உள்ளது என்பதுடன், கடைகளின் பட்டியலும். ஒவ்வொரு 20 நிமிடமும் புதுப்பிக்கப்படுகிறது.`;
    return { title: `${h1}, இறக்குமதி மதுபான விலை`, description: clip(lede, 300), lede, h1 };
  }
  const h1 = `TASMAC Elite price list ${YEAR()}`;
  const lede = `Today's MRP for all ${n(e.skus)} imported and premium bottlings sold at TASMAC Elite shops, from ${rupees(e.min_mrp)}. Whisky, wine, beer, vodka, gin, rum and brandy, with how many of the ${n(e.shops)} Elite shops in Tamil Nadu stock each one now, and the list of Elite shops. Updated every 20 minutes.`;
  return { title: `${h1}, imported liquor prices today`, description: clip(lede, 300), lede, h1 };
}
