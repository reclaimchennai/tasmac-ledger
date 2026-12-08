import 'server-only';
import type { Lang } from './i18n-shared';
import { readDb } from './db';
import { dashboard, DRY_DAYS } from './dashboard';
import { compactRupees } from './format';
import { clip } from './seo';

/**
 * TASMAC dry days: the four days a year every shop in Tamil Nadu stays shut,
 * and what our own sales records show for each one we have seen.
 *
 * The list is the one the shops keep every year: Republic Day, Independence
 * Day, Milad-un-Nabi and Gandhi Jayanti. Three of the four are fixed dates.
 * Milad-un-Nabi follows the moon, so its date is filled in here (MILAD) once
 * the state announces it; until then the page says the date is not yet out
 * rather than guessing. The proof for each past dry day is a day with no sales
 * at all in our fact tables, the same rule the /db dashboard uses.
 *
 * Other closures (elections, local festivals) are ordered separately and are
 * not listed, though they show in the sales records as days with no sales.
 * Copy rule, no colons and no em dashes.
 */

export type DryKey = 'republic' | 'independence' | 'milad' | 'gandhi';

export const DRY_NAMES: Record<DryKey, { en: string; ta: string }> = {
  republic: { en: 'Republic Day', ta: 'குடியரசு தினம்' },
  independence: { en: 'Independence Day', ta: 'சுதந்திர தினம்' },
  milad: { en: 'Milad-un-Nabi', ta: 'மிலாது நபி' },
  gandhi: { en: 'Gandhi Jayanti', ta: 'காந்தி ஜெயந்தி' },
};

const FIXED: { key: DryKey; md: string }[] = [
  { key: 'republic', md: '01-26' },
  { key: 'independence', md: '08-15' },
  { key: 'gandhi', md: '10-02' },
];

/** Milad-un-Nabi as Tamil Nadu observed or announced it. Add each year's date when it is out. */
export const MILAD: Record<number, string> = {
  2026: '2026-08-26',
};

/** Deepavali, to answer "is TASMAC open on Deepavali" from the records. */
const DEEPAVALI: Record<number, string> = { 2026: '2026-11-08' };

export interface DryDay { key: DryKey; date: string | null; year: number }

export function dryDaysOf(year: number): DryDay[] {
  const days: DryDay[] = FIXED.map((f) => ({ key: f.key, date: `${year}-${f.md}`, year }));
  days.push({ key: 'milad', date: MILAD[year] ?? null, year });
  // An unknown Milad-un-Nabi sits in the calendar where it usually falls these years, late summer.
  return days.sort((a, b) => (a.date ?? `${year}-08-20`).localeCompare(b.date ?? `${year}-08-20`));
}

/** Today's date in India. */
export function istToday(now = Date.now()): string {
  return new Date(now + 330 * 60_000).toISOString().slice(0, 10);
}

const daysBetween = (a: string, b: string) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86_400_000);

/** The next dry day with a known date, today included. */
export function nextDryDay(today = istToday()): (DryDay & { date: string; inDays: number }) | null {
  const y = Number(today.slice(0, 4));
  for (const d of [...dryDaysOf(y), ...dryDaysOf(y + 1)]) {
    if (d.date && d.date >= today) return { ...d, date: d.date, inDays: daysBetween(today, d.date) };
  }
  return null;
}

/** Known dry dates in the next year, for the shops' specialOpeningHoursSpecification. */
export function upcomingDryDates(today = istToday()): string[] {
  const y = Number(today.slice(0, 4));
  const end = `${y + 1}${today.slice(4)}`;
  return [...dryDaysOf(y), ...dryDaysOf(y + 1)]
    .map((d) => d.date)
    .filter((d): d is string => !!d && d >= today && d < end);
}

export function dryKeyOn(day: string): DryKey | null {
  const y = Number(day.slice(0, 4));
  return dryDaysOf(y).find((d) => d.date === day)?.key ?? null;
}

export interface DryRecord {
  key: DryKey; date: string;
  /** Sales that trading day and the one before, in rupees. */
  rev: number; eve: number;
  /** The day before against a usual day. */
  eveRatio: number;
}

/**
 * What the sales records show for every declared dry day in the analysis
 * window, from the cached /db dashboard data (no new query).
 */
export function dryRecords(): { records: DryRecord[]; usual: number; deepavali: { date: string; rev: number } | null; from: string } {
  const data = dashboard(null);
  const rev = new Map(data.daily.map((r) => [r.day, Object.values(r.cats).reduce((a, c) => a + c[0], 0) / 100]));
  // A usual day leaves out dry days and their eves, which are a zero and a rush.
  const skip = new Set<string>();
  for (const r of data.daily) if (r.dry) { skip.add(r.day); skip.add(prev(r.day)); }
  const usualDays = data.daily.filter((r) => !skip.has(r.day)).map((r) => rev.get(r.day) ?? 0).sort((a, b) => a - b);
  const usual = usualDays[Math.floor(usualDays.length / 2)] ?? 0;
  const records = Object.entries(DRY_DAYS)
    .filter(([day]) => rev.has(day))
    .map(([day, key]) => {
      const eve = rev.get(prev(day)) ?? 0;
      return { key: key as DryKey, date: day, rev: rev.get(day) ?? 0, eve, eveRatio: usual ? eve / usual : 0 };
    });
  const dv = Object.values(DEEPAVALI).find((d) => rev.has(d));
  return { records, usual, deepavali: dv ? { date: dv, rev: rev.get(dv) ?? 0 } : null, from: data.from };
}

function prev(day: string): string {
  return new Date(Date.parse(day + 'T00:00:00Z') - 86_400_000).toISOString().slice(0, 10);
}

/** Shops with a sale so far in the trading day under way (11 am to 11 am). */
export function shopsSellingNow(now = Date.now()): { day: string; shops: number } {
  const day = new Date(now + (330 - 660) * 60_000).toISOString().slice(0, 10);
  const r = readDb().prepare('SELECT COUNT(*) AS n FROM fact_shop_day WHERE day = ? AND units > 0').get(day) as { n: number };
  return { day, shops: r.n };
}

// ── words ────────────────────────────────────────────────────

const MONTHS = {
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  ta: ['ஜனவரி', 'பிப்ரவரி', 'மார்ச்', 'ஏப்ரல்', 'மே', 'ஜூன்', 'ஜூலை', 'ஆகஸ்ட்', 'செப்டம்பர்', 'அக்டோபர்', 'நவம்பர்', 'டிசம்பர்'],
};
const WEEKDAYS = {
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  ta: ['ஞாயிறு', 'திங்கள்', 'செவ்வாய்', 'புதன்', 'வியாழன்', 'வெள்ளி', 'சனி'],
};

/** "Tuesday 26 January 2027" */
export function dryDate(day: string, lang: Lang, withYear = true): string {
  const [y, m, d] = day.split('-').map(Number);
  const wd = WEEKDAYS[lang][new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${wd} ${d} ${MONTHS[lang][m - 1]}${withYear ? ` ${y}` : ''}`;
}

const crore = (r: number, lang: Lang) => `₹${compactRupees(r, lang)}`;
const times = (x: number) => (Math.round(x * 10) / 10).toLocaleString('en-IN');
const name = (k: DryKey, lang: Lang) => DRY_NAMES[k][lang];

/** The calendar the page lists: the year of the next dry day. */
export function listYear(today = istToday()): number {
  return Number((nextDryDay(today)?.date ?? today).slice(0, 4));
}

export function dryText(lang: Lang, today = istToday()) {
  const y = listYear(today);
  if (lang === 'ta') {
    const h1 = `டாஸ்மாக் விடுமுறை நாட்கள் ${y}`;
    const lede = `தமிழ்நாட்டின் எல்லா டாஸ்மாக் கடைகளும் ஆண்டுக்கு நான்கு நாட்கள் மூடப்படுகின்றன. குடியரசு தினம் (ஜனவரி 26), சுதந்திர தினம் (ஆகஸ்ட் 15), மிலாது நபி, காந்தி ஜெயந்தி (அக்டோபர் 2). ஆகஸ்ட் 2026 முதல் டாஸ்மாக் இருப்பை நாங்கள் படிக்கிறோம், இந்த ஒவ்வொரு நாளிலும் எந்தக் கடையிலும் ஒரு பாட்டில் கூட விற்கப்படவில்லை என்பதை எங்கள் பதிவுகள் காட்டுகின்றன.`;
    return { h1, lede, title: `${h1}, தமிழ்நாடு மதுக்கடை விடுமுறை பட்டியல்`, description: clip(lede, 300) };
  }
  const h1 = `TASMAC holidays ${y}`;
  const lede = `Every TASMAC shop in Tamil Nadu closes on four days a year. These are Republic Day (26 January), Independence Day (15 August), Milad-un-Nabi and Gandhi Jayanti (2 October). We have read TASMAC's stock since August 2026, and our records show not one bottle sold in any shop on each of these days.`;
  return { h1, lede, title: `${h1}, dry days list for Tamil Nadu`, description: clip(lede, 300) };
}

/** The answer to "is TASMAC open today", in one sentence. */
export function openToday(lang: Lang, today = istToday()): { closed: boolean; text: string } {
  const key = dryKeyOn(today);
  const next = nextDryDay(today);
  if (key) {
    return {
      closed: true,
      text: lang === 'ta'
        ? `இல்லை. இன்று ${name(key, lang)}, எல்லா டாஸ்மாக் கடைகளும் மூடப்பட்டுள்ளன.`
        : `No. Today is ${name(key, lang)}, and every TASMAC shop is closed.`,
    };
  }
  const tail = next
    ? lang === 'ta'
      ? ` அடுத்த விடுமுறை ${name(next.key, lang)}, ${dryDate(next.date, lang)}, இன்னும் ${next.inDays} நாட்களில்.`
      : ` The next dry day is ${name(next.key, lang)}, ${dryDate(next.date, lang)}, in ${next.inDays} ${next.inDays === 1 ? 'day' : 'days'}.`
    : '';
  return {
    closed: false,
    text: lang === 'ta'
      ? `ஆம், இன்று டாஸ்மாக் விடுமுறை நாள் அல்ல.${tail}`
      : `Yes, today is not a TASMAC dry day.${tail}`,
  };
}

export function dryFaq(lang: Lang, today = istToday()): { q: string; a: string }[] {
  const { records, usual, deepavali } = dryRecords();
  const next = nextDryDay(today);
  const seen = (k: DryKey) => records.find((r) => r.key === k);
  const out: { q: string; a: string }[] = [];
  const y = listYear(today);
  const days = dryDaysOf(y);
  for (const d of days) {
    const r = seen(d.key);
    const when = d.date ? dryDate(d.date, lang, false) : null;
    if (lang === 'ta') {
      out.push({
        q: `${name(d.key, lang)} அன்று டாஸ்மாக் திறந்திருக்குமா?`,
        a: `இல்லை, ${name(d.key, lang)} டாஸ்மாக் விடுமுறை நாள், எல்லாக் கடைகளும் மூடப்படும்.${when ? ` ${y}-ல் இது ${when}.` : ` ${y}-ல் இதன் தேதி நிலவைப் பொறுத்தது, அரசு அறிவித்ததும் இங்கே சேர்க்கப்படும்.`}${r ? ` ${dryDate(r.date, lang)} அன்று எங்கள் பதிவுகளில் விற்பனை பூஜ்யம்.` : ''}`,
      });
    } else {
      out.push({
        q: `Is TASMAC open on ${name(d.key, lang)}?`,
        a: `No, ${name(d.key, lang)} is a TASMAC dry day and every shop is closed.${when ? ` In ${y} it falls on ${when}.` : ` In ${y} its date depends on the moon and will be added here once the state announces it.`}${r ? ` Our records show no sales at all on ${dryDate(r.date, lang)}.` : ''}`,
      });
    }
  }
  const eve = records.length ? Math.max(...records.map((r) => r.eveRatio)) : 0;
  if (lang === 'ta') {
    if (next) out.push({ q: 'அடுத்த டாஸ்மாக் விடுமுறை எப்போது?', a: `${name(next.key, lang)}, ${dryDate(next.date, lang)}, இன்னும் ${next.inDays} நாட்களில்.` });
    if (records.length && usual) out.push({
      q: 'விடுமுறைக்கு முந்தைய நாள் டாஸ்மாக் விற்பனை அதிகரிக்குமா?',
      a: `ஆம். எங்கள் பதிவுகளில் விடுமுறைக்கு முந்தைய நாள் விற்பனை வழக்கமான நாளை விட ${times(eve)} மடங்கு வரை, அதாவது ${crore(Math.max(...records.map((r) => r.eve)), lang)} வரை சென்றது. வழக்கமான நாள் சுமார் ${crore(usual, lang)}.`,
    });
    if (deepavali && deepavali.rev > 0) out.push({
      q: 'தீபாவளி அன்று டாஸ்மாக் திறந்திருக்குமா?',
      a: `ஆம். தீபாவளி டாஸ்மாக் விடுமுறை நாள் அல்ல. ${dryDate(deepavali.date, lang)} அன்று கடைகள் ${crore(deepavali.rev, lang)} விற்பனை செய்தன.`,
    });
    out.push({ q: 'வேறு எப்போது டாஸ்மாக் மூடப்படும்?', a: 'தேர்தல்கள் மற்றும் உள்ளூர் நிகழ்வுகளுக்கு அரசு அல்லது மாவட்ட ஆட்சியர் தனியாக கடைகளை மூட உத்தரவிடலாம். அவை செய்திகளில் அறிவிக்கப்படும், எங்கள் பதிவுகளில் விற்பனை இல்லாத நாட்களாகத் தெரியும்.' });
    return out;
  }
  if (next) out.push({ q: 'When is the next TASMAC holiday?', a: `${name(next.key, lang)}, ${dryDate(next.date, lang)}, in ${next.inDays} ${next.inDays === 1 ? 'day' : 'days'}.` });
  if (records.length && usual) out.push({
    q: 'Do TASMAC sales rise the day before a dry day?',
    a: `Yes. In our records the day before a dry day sold up to ${times(eve)} times a usual day, as much as ${crore(Math.max(...records.map((r) => r.eve)), lang)} across Tamil Nadu. A usual day is about ${crore(usual, lang)}.`,
  });
  if (deepavali && deepavali.rev > 0) out.push({
    q: 'Is TASMAC open on Deepavali?',
    a: `Yes. Deepavali is not a TASMAC dry day. On ${dryDate(deepavali.date, lang)} the shops sold ${crore(deepavali.rev, lang)}.`,
  });
  out.push({ q: 'When else are TASMAC shops closed?', a: 'The government or a district collector can order shops shut for elections and local events. Those closures are announced in the news, and they show in our records as days with no sales.' });
  return out;
}

/** One line for the area and shop map FAQs, pointing to the list. */
export function closedFaqItem(lang: Lang, today = istToday()): { q: string; a: string } {
  const next = nextDryDay(today);
  if (lang === 'ta') {
    return {
      q: 'டாஸ்மாக் கடைகள் எப்போது மூடப்படும்?',
      a: `ஆண்டுக்கு நான்கு விடுமுறை நாட்களில், குடியரசு தினம், சுதந்திர தினம், மிலாது நபி, காந்தி ஜெயந்தி.${next ? ` அடுத்தது ${name(next.key, lang)}, ${dryDate(next.date, lang)}.` : ''} முழுப் பட்டியல் டாஸ்மாக் விடுமுறை நாட்கள் பக்கத்தில் உள்ளது.`,
    };
  }
  return {
    q: 'When are TASMAC shops closed?',
    a: `On the four dry days every year, Republic Day, Independence Day, Milad-un-Nabi and Gandhi Jayanti.${next ? ` The next is ${name(next.key, lang)}, ${dryDate(next.date, lang)}.` : ''} The full list is on the TASMAC holidays page.`,
  };
}
