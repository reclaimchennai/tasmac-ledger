import type { Lang } from './i18n-shared';
import { clip, tidy } from './seo';

/**
 * Words for the "TASMAC near <area>" pages and the shop FAQs, English and Tamil.
 *
 * Everything here comes from our own tables (the shop register, the latest
 * stock sweep, and the closure list of G.O.(Ms) No.129 dated 12 May 2026).
 * Opening hours are not stated, because TASMAC has published no notice we can
 * cite for them. Dry days come from dry-days.ts, checked against our sales records. Copy rule, no colons and no em dashes.
 */

const n = (x: number) => Math.round(x).toLocaleString('en-IN');
const fit = (t: string, lang: Lang) => (t.length <= 52 ? `${t} | ${lang === 'ta' ? 'டாஸ்மாக்' : 'TASMAC'}` : t);

export interface AreaFacts {
  area: string;
  district: string;
  shops: number;
  reporting: number;
  units: number;
  elite: number;
  closed: number;
  at: string;
  top?: { shop_no: number; address: string; units: number; skus: number } | null;
  eliteShops: number[];
  nearestElite?: { area: string } | null;
}

const placeOf = (f: AreaFacts) => (tidy(f.area) === tidy(f.district) ? tidy(f.area) : `${tidy(f.area)}, ${tidy(f.district)}`);

export function areaText(f: AreaFacts, lang: Lang) {
  const area = tidy(f.area);
  const place = placeOf(f);
  if (lang === 'ta') {
    const h1 = `${area} அருகில் டாஸ்மாக் கடைகள்`;
    const lede = `${place} பகுதியில் ${n(f.shops)} டாஸ்மாக் கடைகள், கடை எண், முகவரி, வரைபடம், இப்போது ஒவ்வொரு கடையிலும் உள்ள இருப்புடன்.${f.elite ? ` இவற்றில் ${n(f.elite)} எலைட் கடைகள்.` : ''} கடைசி கணக்கெடுப்பில் ${n(f.reporting)} கடைகளில் ${n(f.units)} பாட்டில்கள் இருந்தன. ஒவ்வொரு 20 நிமிடமும் டாஸ்மாக் தரவிலிருந்து புதுப்பிக்கப்படுகிறது.`;
    return { h1, lede, title: fit(`${place} டாஸ்மாக் கடைகள், ${n(f.shops)} கடைகள், நேரடி இருப்பு`, lang), description: clip(lede, 300) };
  }
  const h1 = `TASMAC shops near ${area}`;
  const lede = `${n(f.shops)} TASMAC shops in ${place}, with shop number, address, map and what each one has in stock now.${f.elite ? ` ${n(f.elite)} of them ${f.elite === 1 ? 'is an Elite shop' : 'are Elite shops'}.` : ''} At the last count ${n(f.reporting)} shops here held ${n(f.units)} bottles. Read from TASMAC every 20 minutes.`;
  return { h1, lede, title: fit(`TASMAC near ${place}, ${n(f.shops)} shops with live stock`, lang), description: clip(lede, 300) };
}

export function areaFaq(f: AreaFacts, lang: Lang): { q: string; a: string }[] {
  const area = tidy(f.area);
  const place = placeOf(f);
  const out: { q: string; a: string }[] = [];
  if (lang === 'ta') {
    out.push({
      q: `${area} பகுதியில் எத்தனை டாஸ்மாக் கடைகள் உள்ளன?`,
      a: `${place} பகுதியில் ${n(f.shops)} டாஸ்மாக் கடைகள் இருப்பு அறிவித்துள்ளன. ${f.at} அன்று நடந்த கடைசி கணக்கெடுப்பில் ${n(f.reporting)} கடைகள் இருப்புத் தகவல் அனுப்பின.`,
    });
    if (f.top) out.push({
      q: `${area} பகுதியில் எந்த டாஸ்மாக் கடையில் அதிக இருப்பு உள்ளது?`,
      a: `கடை எண் ${f.top.shop_no}${f.top.address ? `, ${f.top.address}` : ''}. கடைசி கணக்கெடுப்பில் ${n(f.top.skus)} வகைகளில் ${n(f.top.units)} பாட்டில்கள் இருந்தன.`,
    });
    out.push({
      q: `${area} பகுதியில் டாஸ்மாக் எலைட் கடை உள்ளதா?`,
      a: f.eliteShops.length
        ? `ஆம், ${f.eliteShops.length === 1 ? 'கடை எண்' : 'கடை எண்கள்'} ${f.eliteShops.join(', ')}. எலைட் கடைகள் இறக்குமதி மற்றும் பிரீமியம் மதுபானங்களையும் விற்கின்றன.`
        : `இல்லை.${f.nearestElite ? ` அருகிலுள்ள எலைட் கடைகள் ${tidy(f.nearestElite.area)} பகுதியில் உள்ளன.` : ''} எல்லா எலைட் கடைகளும் எலைட் விலைப் பட்டியல் பக்கத்தில் உள்ளன.`,
    });
    out.push({
      q: `${area} பகுதியில் டாஸ்மாக் விலை வேறுபடுமா?`,
      a: 'இல்லை. டாஸ்மாக் தமிழ்நாடு முழுவதும் ஒரே அச்சிடப்பட்ட MRP-யில் விற்கிறது. இன்றைய விலைகள் விலைப் பட்டியல் பக்கத்தில் உள்ளன.',
    });
    if (f.closed) out.push({
      q: `${area} பகுதியில் டாஸ்மாக் கடைகள் மூடப்பட்டனவா?`,
      a: `ஆம், ${n(f.closed)} கடைகள் G.O.(Ms) No.129 (12 மே 2026) ஆணையின்படி மூடப்பட்ட டாஸ்மாக் கடைகளின் பட்டியலில் உள்ளன. அவை இந்தப் பட்டியலில் சேர்க்கப்படவில்லை.`,
    });
    return out;
  }
  out.push({
    q: `How many TASMAC shops are there in ${area}?`,
    a: `${n(f.shops)} TASMAC shops in ${place} have reported stock. ${n(f.reporting)} of them reported at the latest count, ${f.at}.`,
  });
  if (f.top) out.push({
    q: `Which TASMAC shop in ${area} has the most stock?`,
    a: `Shop ${f.top.shop_no}${f.top.address ? `, ${f.top.address}` : ''}. It held ${n(f.top.units)} bottles of ${n(f.top.skus)} bottlings at the last count.`,
  });
  out.push({
    q: `Is there a TASMAC Elite shop in ${area}?`,
    a: f.eliteShops.length
      ? `Yes, shop ${f.eliteShops.length === 1 ? 'number' : 'numbers'} ${f.eliteShops.join(', ')}. Elite shops also sell imported and premium brands.`
      : `No.${f.nearestElite ? ` The nearest Elite shops are in ${tidy(f.nearestElite.area)}.` : ''} Every Elite shop is listed on the TASMAC Elite price list page.`,
  });
  out.push({
    q: `Are TASMAC prices different in ${area}?`,
    a: 'No. TASMAC sells at the same printed MRP everywhere in Tamil Nadu. Today’s prices are on the TASMAC price list page.',
  });
  if (f.closed) out.push({
    q: `Were TASMAC shops in ${area} closed?`,
    a: `Yes, ${n(f.closed)} ${f.closed === 1 ? 'shop' : 'shops'} here ${f.closed === 1 ? 'is' : 'are'} on the list of TASMAC shops closed under G.O.(Ms) No.129 dated 12 May 2026. ${f.closed === 1 ? 'It is' : 'They are'} left out of this list.`,
  });
  return out;
}

/** The area index (/near). */
export function areasIndexText(o: { areas: number; shops: number; districts: number }, lang: Lang) {
  if (lang === 'ta') {
    const h1 = 'பகுதி வாரியாக டாஸ்மாக் கடைகள்';
    const lede = `தமிழ்நாட்டின் ${n(o.districts)} மாவட்டங்களில் ${n(o.areas)} பகுதிகளில் ${n(o.shops)} டாஸ்மாக் கடைகள். உங்கள் பகுதியைத் திறந்து கடை எண், முகவரி, வரைபடம், இப்போதைய இருப்பைப் பாருங்கள். உங்கள் இடத்திலிருந்து அருகிலுள்ள கடைகளுக்கு கடைகள் வரைபடத்தைப் பயன்படுத்துங்கள்.`;
    return { h1, lede, title: 'அருகிலுள்ள டாஸ்மாக் கடை, பகுதி வாரியாக கடைப் பட்டியல்', description: clip(lede, 300) };
  }
  const h1 = 'TASMAC shops by area';
  const lede = `${n(o.shops)} TASMAC shops in ${n(o.areas)} areas across ${n(o.districts)} districts of Tamil Nadu. Open your area for shop numbers, addresses, a map and what each shop has in stock now. For the shops nearest you, use the shop map and tap Locate me.`;
  return { h1, lede, title: 'TASMAC near me by area, shop list for every taluk', description: clip(lede, 300) };
}

/** Questions on the shop map page (/shops). */
export function shopsFaq(o: { shops: number; elite: number; areas: number }, lang: Lang): { q: string; a: string }[] {
  if (lang === 'ta') {
    return [
      { q: 'அருகிலுள்ள டாஸ்மாக் கடையை எப்படிக் கண்டுபிடிப்பது?', a: `இந்த வரைபடத்தில் "என் இடம்" பொத்தானைத் தட்டுங்கள், அல்லது பகுதி வாரியான பட்டியலில் உங்கள் பகுதியைத் திறங்கள். ${n(o.areas)} பகுதிகளுக்கும் தனிப் பக்கம் உண்டு.` },
      { q: 'தமிழ்நாட்டில் எத்தனை டாஸ்மாக் கடைகள் உள்ளன?', a: `டாஸ்மாக் பதிவேட்டில் இருப்பு அறிவித்த ${n(o.shops)} கடைகள் இந்த வரைபடத்தில் உள்ளன. G.O.(Ms) No.129 (12 மே 2026) ஆணையின்படி மூடப்பட்ட கடைகள் தனியாகக் குறிக்கப்பட்டுள்ளன.` },
      { q: 'ஒரு கடையில் என்ன இருப்பு உள்ளது என்று எப்படித் தெரியும்?', a: 'கடையைத் திறந்தால் ஒவ்வொரு வகையின் இருப்பும் விலையும் தெரியும். டாஸ்மாக் தரவிலிருந்து ஒவ்வொரு 20 நிமிடமும் படிக்கப்படுகிறது.' },
      { q: 'டாஸ்மாக் எலைட் கடைகள் எங்கே உள்ளன?', a: `${n(o.elite)} எலைட் கடைகள் உள்ளன. அவை எலைட் விலைப் பட்டியல் பக்கத்திலும், ஒவ்வொரு பகுதிப் பக்கத்திலும் குறிக்கப்பட்டுள்ளன.` },
    ];
  }
  return [
    { q: 'How do I find the nearest TASMAC shop?', a: `Tap Locate me on this map, or open your area in the list of shops by area. Each of the ${n(o.areas)} areas has its own page with shop numbers, addresses and stock.` },
    { q: 'How many TASMAC shops are there in Tamil Nadu?', a: `${n(o.shops)} shops in TASMAC's register have reported stock and are on this map. Shops closed under G.O.(Ms) No.129 dated 12 May 2026 are marked as closed.` },
    { q: 'How do I know what a TASMAC shop has in stock?', a: 'Open the shop. It lists every bottling the shop holds with its MRP, read from TASMAC’s own feed every 20 minutes.' },
    { q: 'Where are the TASMAC Elite shops?', a: `There are ${n(o.elite)} Elite shops. They are on the TASMAC Elite price list page and marked on every area page.` },
  ];
}

/** Questions on the price list (/catalogue). */
export function priceFaq(o: { skus: number; brands: number; min: string }, lang: Lang): { q: string; a: string }[] {
  if (lang === 'ta') {
    return [
      { q: 'சென்னையிலும் மற்ற மாவட்டங்களிலும் டாஸ்மாக் விலை ஒன்றா?', a: 'ஆம். டாஸ்மாக் தமிழ்நாடு முழுவதும் ஒரே அச்சிடப்பட்ட MRP-யில் விற்கிறது. இந்தப் பட்டியலில் உள்ள விலை எல்லாக் கடைகளுக்கும் பொருந்தும்.' },
      { q: 'இந்த விலைப் பட்டியல் எவ்வளவு புதியது?', a: 'விலைகள் டாஸ்மாக்கின் சொந்தத் தரவிலிருந்து ஒவ்வொரு 20 நிமிடமும் படிக்கப்படுகின்றன. ஒவ்வொரு வகையின் பக்கத்திலும் 2012 முதல் விலை வரலாறு உள்ளது.' },
      { q: 'டாஸ்மாக்கில் எத்தனை மதுபான வகைகள் விற்கப்படுகின்றன?', a: `${n(o.brands)} பிராண்டுகளில் ${n(o.skus)} வகைகள், ${o.min} முதல்.` },
      { q: 'இறக்குமதி மதுபான விலை எங்கே?', a: 'இறக்குமதி மற்றும் பிரீமியம் வகைகள் எலைட் விலைப் பட்டியல் பக்கத்தில் உள்ளன. அவை எலைட் கடைகளில் விற்கப்படுகின்றன.' },
    ];
  }
  return [
    { q: 'Is the TASMAC price the same in Chennai and other districts?', a: 'Yes. TASMAC sells at the same printed MRP everywhere in Tamil Nadu, so the price on this list holds in every shop.' },
    { q: 'How up to date is this TASMAC price list?', a: 'Prices are read from TASMAC’s own feed every 20 minutes. Each bottling’s page also shows its price history back to 2012.' },
    { q: 'How many drinks does TASMAC sell?', a: `${n(o.skus)} bottlings of ${n(o.brands)} brands, from ${o.min}.` },
    { q: 'Where is the price list for imported liquor?', a: 'Imported and premium bottlings are on the TASMAC Elite price list. They are sold at TASMAC Elite shops.' },
  ];
}
