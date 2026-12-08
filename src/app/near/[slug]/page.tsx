import Link from 'next/link';
import { notFound } from 'next/navigation';
import { areaShops } from '@/lib/queries';
import { areaBySlug, areaPath, nearestAreas, type Area } from '@/lib/areas';
import { areaFaq, areaText, type AreaFacts } from '@/lib/area-text';
import { closedFaqItem, hoursFaq } from '@/lib/dry-days';
import { Crumb, Empty, F, SectionHead, Stat } from '@/components/ui';
import { Faq } from '@/components/faq';
import { compactCount, count, stamp } from '@/lib/format';
import { page as i18n, type Localised } from '@/lib/i18n';
import type { Lang } from '@/lib/i18n-shared';
import { JsonLd, breadcrumbLd, faqLd, itemListLd, plainAddress, seo, tidy } from '@/lib/seo';
import { SITE } from '@/lib/public-api-urls';
import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';

/**
 * "TASMAC near <area>": one page per taluk with a trading shop, listing its
 * shops with address, map link and the stock each held at the latest sweep,
 * the nearest other areas, and a few questions answered from the same data.
 */

const UI = {
  en: {
    kicker: 'Shops by area', shops: 'Shops', shopsSub: 'trading in this area', reporting: 'Reported', reportingSub: 'at the last count',
    bottles: 'Bottles', bottlesSub: 'on shelves now', elite: 'Elite shops', eliteSub: 'imported and premium range',
    list: 'TASMAC shops in {area}', listNote: 'most stock first', shop: 'Shop', address: 'Address', bottlings: 'Bottlings', counted: 'Counted',
    map: 'Map', eliteTag: 'Elite', noReport: 'no report', near: 'Areas near {area}', nearNote: 'by distance between their shops',
    district: 'All TASMAC shops in {district}', faq: 'Questions', all: 'All areas', prices: 'TASMAC price list', eliteList: 'TASMAC Elite price list',
    mapAll: 'Shop map with Locate me', km: '{n} km', empty: 'No shop in this area has reported stock.',
  },
  ta: {
    kicker: 'பகுதி வாரியாக கடைகள்', shops: 'கடைகள்', shopsSub: 'இந்தப் பகுதியில் விற்பனையில்', reporting: 'அறிவித்தவை', reportingSub: 'கடைசி கணக்கெடுப்பில்',
    bottles: 'பாட்டில்கள்', bottlesSub: 'இப்போது இருப்பில்', elite: 'எலைட் கடைகள்', eliteSub: 'இறக்குமதி, பிரீமியம்',
    list: '{area} டாஸ்மாக் கடைகள்', listNote: 'அதிக இருப்பு முதலில்', shop: 'கடை', address: 'முகவரி', bottlings: 'வகைகள்', counted: 'கணக்கெடுப்பு',
    map: 'வரைபடம்', eliteTag: 'எலைட்', noReport: 'தகவல் இல்லை', near: '{area} அருகிலுள்ள பகுதிகள்', nearNote: 'கடைகளுக்கு இடையிலான தூரப்படி',
    district: '{district} மாவட்டத்தின் எல்லா டாஸ்மாக் கடைகளும்', faq: 'கேள்விகள்', all: 'எல்லாப் பகுதிகளும்', prices: 'டாஸ்மாக் விலைப் பட்டியல்', eliteList: 'டாஸ்மாக் எலைட் விலைப் பட்டியல்',
    mapAll: 'கடைகள் வரைபடம், என் இடம்', km: '{n} கி.மீ', empty: 'இந்தப் பகுதியில் எந்தக் கடையும் இருப்பு அறிவிக்கவில்லை.',
  },
};
const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');

function facts(a: Area, shops: ReturnType<typeof areaShops>, lang: Lang, L: Localised): AreaFacts {
  const top = shops.find((s) => s.units);
  const eliteShops = shops.filter((s) => s.shop_class === 'elite').map((s) => s.shop_no);
  const nearestElite = eliteShops.length ? null : nearestAreas(a, 40).find((b) => b.elite > 0) ?? null;
  const name = (x: { taluk_id: number; taluk: string }) => (lang === 'ta' ? L('taluk', x.taluk_id, x.taluk) : x.taluk);
  return {
    area: name(a),
    district: lang === 'ta' ? L('district', a.district_id, a.district) : a.district,
    shops: a.shops, reporting: a.reporting, units: a.units, elite: eliteShops.length, closed: a.closed,
    // Date only: a clock time would put a colon into the answer text.
    at: (stamp(a.reported_at, { lang }) || '').split(',')[0],
    top: top ? { shop_no: top.shop_no, address: plainAddress(top.address), units: top.units ?? 0, skus: top.sku_count ?? 0 } : null,
    eliteShops,
    nearestElite: nearestElite ? { area: name(nearestElite) } : null,
  };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const a = areaBySlug((await params).slug);
  if (!a) return {};
  const { lang, L } = await i18n();
  const text = areaText(facts(a, areaShops(a.taluk_id), lang, L), lang);
  return seo({ title: text.title, description: text.description, path: areaPath(a), lang });
}

export default async function AreaPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const a = areaBySlug(slug);
  if (!a) notFound();
  const { lang, L } = await i18n();
  const u = UI[lang];
  const shops = areaShops(a.taluk_id);
  const f = facts(a, shops, lang, L);
  const text = areaText(f, lang);
  const faq = [...areaFaq(f, lang), hoursFaq(lang)[0], closedFaqItem(lang)];
  const near = nearestAreas(a, 8);
  const areaName = f.area;
  const districtName = f.district;
  const maps = (s: { lat: number | null; lon: number | null }) =>
    s.lat != null && s.lon != null ? `https://www.google.com/maps/search/?api=1&query=${s.lat},${s.lon}` : null;
  const addr = (s: string | null) => (s ? s.replace(/\s+/g, ' ').trim() : '–');

  return (
    <>
      <JsonLd
        nodes={[
          breadcrumbLd([
            { name: 'Shops by area', path: '/near' },
            { name: tidy(a.district), path: `/districts/${a.district_id}` },
            { name: `TASMAC near ${tidy(a.taluk)}` },
          ]),
          {
            ...itemListLd(`TASMAC shops in ${tidy(a.taluk)}, ${tidy(a.district)}`, shops.map((s) => ({
              name: `TASMAC shop ${s.shop_no}${s.shop_class === 'elite' ? ' (Elite)' : ''}`, path: `/shops/${s.shop_no}`,
            }))),
            '@id': `${SITE}${areaPath(a)}#shops`,
          },
          faqLd(areaPath(a), faq),
        ]}
      />
      <Crumb items={[{ href: '/near', label: u.kicker }, { href: `/districts/${a.district_id}`, label: districtName }, { label: areaName }]} />

      <section className="pb-6">
        <div className="lg-split">
          <div>
            <div className="label ox mb-2">{u.kicker} · {districtName}</div>
            <h1 className="h1" style={{ fontSize: 'clamp(30px, 8vw, 64px)' }}>{text.h1}</h1>
            <p className="t-md dim measure mt-3">{text.lede}</p>
            <div className="row g-2 wrap mt-4">
              <Link href="/shops" className="chip">{u.mapAll}</Link>
              <Link href="/catalogue" className="chip">{u.prices}</Link>
              {a.elite ? <Link href="/elite" className="chip">{u.eliteList}</Link> : null}
            </div>
          </div>
          <div className="grid gc-2 rule-t rule-l mt-6">
            <div className="rule-r rule-b"><Stat label={u.shops} value={count(a.shops)} sub={u.shopsSub} accent="var(--oxblood)" /></div>
            <div className="rule-b"><Stat label={u.reporting} value={count(a.reporting)} sub={`${u.reportingSub}, ${stamp(a.reported_at, { lang })}`} /></div>
            <div className="rule-r rule-b"><Stat label={u.bottles} value={compactCount(a.units, lang)} sub={u.bottlesSub} /></div>
            <div className="rule-b"><Stat label={u.elite} value={count(f.elite)} sub={u.eliteSub} /></div>
          </div>
        </div>
      </section>

      <section className="section">
        <SectionHead n="01" title={fill(u.list, { area: areaName })} note={u.listNote} />
        {shops.length === 0 ? <Empty>{u.empty}</Empty> : (
          <>
            <div className="only-wide wrap-x">
              <table className="ledger">
                <thead>
                  <tr>
                    <th>{u.shop}</th>
                    <th>{u.address}</th>
                    <th className="r">{u.bottlings}</th>
                    <th className="r">{u.bottles}</th>
                    <th className="r">{u.counted}</th>
                    <th className="r">{u.map}</th>
                  </tr>
                </thead>
                <tbody>
                  {shops.map((s) => {
                    const m = maps(s);
                    return (
                      <tr key={s.shop_no}>
                        <td className="nowrap">
                          <Link href={`/shops/${s.shop_no}`} className="link-ox num">#{s.shop_no}</Link>
                          {s.shop_class === 'elite' ? <Link href="/elite" className="label br" style={{ marginLeft: 8 }}>{u.eliteTag}</Link> : null}
                        </td>
                        <td className="t-xs dim-2" style={{ maxWidth: 420 }}>{addr(s.address)}</td>
                        <td className="r num">{s.sku_count ?? '–'}</td>
                        <td className="r num med">{s.units != null ? compactCount(s.units, lang) : '–'}</td>
                        <td className="r num t-xs dim-2">{s.reported_at ? stamp(s.reported_at, { lang }) : u.noReport}</td>
                        <td className="r">{m ? <a href={m} target="_blank" rel="noreferrer noopener" className="link-ox t-xs">{u.map}</a> : '–'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="only-narrow">
              {shops.map((s) => (
                <Link key={s.shop_no} href={`/shops/${s.shop_no}`} className="record">
                  <div className="record-head">
                    <span className="record-title"><span className="num ox">#{s.shop_no}</span>{s.shop_class === 'elite' ? ` · ${u.eliteTag}` : ''}</span>
                    <span className="num t-sm med shrink-0">{s.units != null ? compactCount(s.units, lang) : '–'}</span>
                  </div>
                  <div className="t-xs dim-2 mt-1">{addr(s.address)}</div>
                  <div className="record-meta">
                    <F k={u.bottlings} v={s.sku_count ?? '–'} />
                    <F k={u.counted} v={s.reported_at ? stamp(s.reported_at, { lang }) : u.noReport} />
                  </div>
                </Link>
              ))}
            </div>
          </>
        )}
      </section>

      {near.length > 0 && (
        <section className="section">
          <SectionHead n="02" title={fill(u.near, { area: areaName })} note={u.nearNote} />
          <div className="row g-2 wrap">
            {near.map((b) => (
              <Link key={b.taluk_id} href={areaPath(b)} className="chip">
                {lang === 'ta' ? L('taluk', b.taluk_id, b.taluk) : tidy(b.taluk)} · {count(b.shops)} · {fill(u.km, { n: b.km < 10 ? b.km.toFixed(1) : String(Math.round(b.km)) })}
              </Link>
            ))}
          </div>
          <p className="t-sm mt-4">
            <Link href={`/districts/${a.district_id}`} className="link-ox">{fill(u.district, { district: districtName })}</Link>
            {' · '}
            <Link href="/near" className="link-ox">{u.all}</Link>
          </p>
        </section>
      )}

      <Faq n="03" title={u.faq} items={faq} />
    </>
  );
}

