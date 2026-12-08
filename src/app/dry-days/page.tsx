import Link from 'next/link';
import type { Metadata } from 'next';
import { Crumb, SectionHead, Stat } from '@/components/ui';
import { Faq } from '@/components/faq';
import { compactRupees, count } from '@/lib/format';
import { page as i18n } from '@/lib/i18n';
import { JsonLd, breadcrumbLd, faqLd, seo } from '@/lib/seo';
import { SITE } from '@/lib/public-api-urls';
import {
  DRY_NAMES, dryDate, dryDaysOf, dryFaq, dryRecords, dryText, istToday, listYear, nextDryDay, openToday, shopsSellingNow,
} from '@/lib/dry-days';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await i18n();
  return seo({ ...dryText(lang), lang, path: '/dry-days' });
}

const UI = {
  en: {
    kicker: 'Dry days', opens: 'Opens', closes: 'Closes', opensV: '12 noon', closesV: '10 pm', hoursSub: 'every day but the dry days', open: 'Is TASMAC open today?', selling: 'Shops with a sale', sellingSub: 'in the trading day from 11 am {day}',
    next: 'Next dry day', inDays: 'in {n} days', today: 'today', list: 'TASMAC dry days {y}', listNote: 'every shop in Tamil Nadu is closed',
    holiday: 'Holiday', date: 'Date', status: 'Status', tba: 'Date not yet announced', past: 'Past', upcoming: 'In {n} days', isToday: 'Today',
    records: 'What our records show', recordsNote: 'sales across Tamil Nadu',
    sales: 'Sales that day', eve: 'The day before', vs: 'Against a usual day', none: 'No sales',
    recordsLede: 'We read the stock of every TASMAC shop every 20 minutes and work out sales from what leaves the shelves. A trading day runs from 11 am to 11 am. On each dry day since we began, no shop sold anything. A usual day sells about {usual}.',
    other: 'Other closures', otherText: 'The government or a district collector can also order shops shut for elections and local events. Those closures are not on this list. They are announced in the news, and they show in the sales dashboard as days with no sales.',
    dashboard: 'Daily sales dashboard', shops: 'Shops near you', faq: 'Questions',
  },
  ta: {
    kicker: 'விடுமுறை நாட்கள்', opens: 'திறக்கும் நேரம்', closes: 'மூடும் நேரம்', opensV: 'மதியம் 12', closesV: 'இரவு 10', hoursSub: 'விடுமுறை நாட்கள் தவிர தினமும்', open: 'இன்று டாஸ்மாக் திறந்திருக்குமா?', selling: 'விற்பனை செய்த கடைகள்', sellingSub: '{day} காலை 11 மணி முதல்',
    next: 'அடுத்த விடுமுறை', inDays: 'இன்னும் {n} நாட்களில்', today: 'இன்று', list: 'டாஸ்மாக் விடுமுறை நாட்கள் {y}', listNote: 'தமிழ்நாட்டின் எல்லாக் கடைகளும் மூடப்படும்',
    holiday: 'விடுமுறை', date: 'தேதி', status: 'நிலை', tba: 'தேதி இன்னும் அறிவிக்கப்படவில்லை', past: 'முடிந்தது', upcoming: 'இன்னும் {n} நாட்களில்', isToday: 'இன்று',
    records: 'எங்கள் பதிவுகள் காட்டுவது', recordsNote: 'தமிழ்நாடு முழுவதும் விற்பனை',
    sales: 'அன்றைய விற்பனை', eve: 'முந்தைய நாள்', vs: 'வழக்கமான நாளுடன்', none: 'விற்பனை இல்லை',
    recordsLede: 'ஒவ்வொரு டாஸ்மாக் கடையின் இருப்பையும் 20 நிமிடத்துக்கு ஒருமுறை படித்து, அலமாரியிலிருந்து குறைவதை வைத்து விற்பனையைக் கணக்கிடுகிறோம். ஒரு வணிக நாள் காலை 11 மணி முதல் மறுநாள் காலை 11 மணி வரை. நாங்கள் தொடங்கியதிலிருந்து ஒவ்வொரு விடுமுறை நாளிலும் எந்தக் கடையும் எதையும் விற்கவில்லை. வழக்கமான நாளில் சுமார் {usual} விற்பனை.',
    other: 'வேறு மூடல்கள்', otherText: 'தேர்தல்கள் மற்றும் உள்ளூர் நிகழ்வுகளுக்கு அரசு அல்லது மாவட்ட ஆட்சியர் தனியாக கடைகளை மூட உத்தரவிடலாம். அவை இந்தப் பட்டியலில் இல்லை. அவை செய்திகளில் அறிவிக்கப்படும், விற்பனைப் பலகையில் விற்பனை இல்லாத நாட்களாகத் தெரியும்.',
    dashboard: 'தினசரி விற்பனைப் பலகை', shops: 'அருகிலுள்ள கடைகள்', faq: 'கேள்விகள்',
  },
};
const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');

/**
 * TASMAC dry days: whether the shops are open today, the year's list, and what
 * our sales records show on each past dry day. Built for the "tasmac holiday",
 * "tasmac dry days" and "is tasmac open today" searches.
 */
export default async function DryDays() {
  const { lang } = await i18n();
  const u = UI[lang];
  const today = istToday();
  const text = dryText(lang, today);
  const y = listYear(today);
  const days = dryDaysOf(y);
  const next = nextDryDay(today);
  const open = openToday(lang, today);
  const now = shopsSellingNow();
  const { records, usual } = dryRecords();
  const faq = dryFaq(lang, today);
  const money = (r: number) => `₹${compactRupees(r, lang)}`;
  const between = (a: string, b: string) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86_400_000);

  return (
    <>
      <JsonLd
        nodes={[
          breadcrumbLd([{ name: 'TASMAC holidays' }]),
          {
            '@type': 'ItemList',
            '@id': `${SITE}/dry-days#list`,
            name: `TASMAC dry days ${y}`,
            itemListElement: days.map((d, i) => ({
              '@type': 'ListItem',
              position: i + 1,
              name: `${DRY_NAMES[d.key].en}${d.date ? `, ${dryDate(d.date, 'en')}` : ''}`,
            })),
          },
          faqLd('/dry-days', faq),
        ]}
      />
      <Crumb items={[{ label: u.kicker }]} />

      <section className="pb-6">
        <div className="lg-split">
          <div>
            <div className="label ox mb-2">{u.kicker}</div>
            <h1 className="h1" style={{ fontSize: 'clamp(30px, 8vw, 64px)' }}>{text.h1}</h1>
            <p className="t-md dim measure mt-3">{text.lede}</p>
            <h2 className="h3 mt-6">{u.open}</h2>
            <p className="t-lg mt-2" style={open.closed ? { color: 'var(--oxblood)' } : undefined}>{open.text}</p>
            <div className="row g-2 wrap mt-4">
              <Link href="/shops" className="chip">{u.shops}</Link>
              <Link href="/db" className="chip">{u.dashboard}</Link>
            </div>
          </div>
          <div className="grid gc-2 rule-t rule-l mt-6">
            <div className="rule-r rule-b">
              <Stat
                label={u.next}
                value={next ? DRY_NAMES[next.key][lang] : '–'}
                sub={next ? `${dryDate(next.date, lang)}, ${next.inDays ? fill(u.inDays, { n: String(next.inDays) }) : u.today}` : undefined}
                accent="var(--oxblood)"
              />
            </div>
            <div className="rule-b">
              <Stat label={u.selling} value={count(now.shops)} sub={fill(u.sellingSub, { day: dryDate(now.day, lang, false) })} />
            </div>
            <div className="rule-r rule-b">
              <Stat label={u.opens} value={u.opensV} sub={u.hoursSub} />
            </div>
            <div className="rule-b">
              <Stat label={u.closes} value={u.closesV} sub={u.hoursSub} />
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <SectionHead n="01" title={fill(u.list, { y: String(y) })} note={u.listNote} />
        <div className="wrap-x">
          <table className="ledger">
            <thead>
              <tr><th>{u.holiday}</th><th>{u.date}</th><th className="r">{u.status}</th></tr>
            </thead>
            <tbody>
              {days.map((d) => {
                const n = d.date ? between(today, d.date) : null;
                return (
                  <tr key={d.key}>
                    <td className="t-sm">{DRY_NAMES[d.key][lang]}</td>
                    <td className="t-sm">{d.date ? dryDate(d.date, lang) : u.tba}</td>
                    <td className="r t-sm dim">{n == null ? '–' : n < 0 ? u.past : n === 0 ? u.isToday : fill(u.upcoming, { n: String(n) })}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {records.length ? (
        <section className="section">
          <SectionHead n="02" title={u.records} note={u.recordsNote} />
          <p className="t-md dim measure mb-4">{fill(u.recordsLede, { usual: money(usual) })}</p>
          <div className="wrap-x">
            <table className="ledger">
              <thead>
                <tr><th>{u.holiday}</th><th>{u.date}</th><th className="r">{u.sales}</th><th className="r">{u.eve}</th><th className="r">{u.vs}</th></tr>
              </thead>
              <tbody>
                {records.map((r) => (
                  <tr key={r.date}>
                    <td className="t-sm">{DRY_NAMES[r.key][lang]}</td>
                    <td className="t-sm">{dryDate(r.date, lang)}</td>
                    <td className="r t-sm">{r.rev > 0 ? money(r.rev) : u.none}</td>
                    <td className="r t-sm">{money(r.eve)}</td>
                    <td className="r t-sm">{(Math.round(r.eveRatio * 10) / 10).toLocaleString('en-IN')}×</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <section className="section">
        <SectionHead n="03" title={u.other} />
        <p className="t-md dim measure">{u.otherText}</p>
      </section>

      <Faq n="04" title={u.faq} items={faq} />
    </>
  );
}
