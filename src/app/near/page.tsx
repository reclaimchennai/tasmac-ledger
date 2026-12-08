import Link from 'next/link';
import { allAreas, areaPath, type Area } from '@/lib/areas';
import { areasIndexText } from '@/lib/area-text';
import { Crumb, SectionHead } from '@/components/ui';
import { count } from '@/lib/format';
import { page as i18n } from '@/lib/i18n';
import { JsonLd, breadcrumbLd, itemListLd, seo, tidy } from '@/lib/seo';
import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';

/** Every area (taluk) with a trading TASMAC shop, grouped by district. */

function summary() {
  const list = allAreas();
  return {
    list,
    o: { areas: list.length, shops: list.reduce((s, a) => s + a.shops, 0), districts: new Set(list.map((a) => a.district_id)).size },
  };
}

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await i18n();
  const text = areasIndexText(summary().o, lang);
  return seo({ title: text.title, description: text.description, path: '/near', lang });
}

export default async function NearIndex() {
  const { lang, L } = await i18n();
  const { list, o } = summary();
  const text = areasIndexText(o, lang);
  const byDistrict = new Map<number, Area[]>();
  for (const a of list) byDistrict.set(a.district_id, [...(byDistrict.get(a.district_id) ?? []), a]);
  const districtName = (a: Area) => (lang === 'ta' ? L('district', a.district_id, a.district) : tidy(a.district));
  const groups = [...byDistrict.values()].sort((x, y) => districtName(x[0]).localeCompare(districtName(y[0])));

  return (
    <>
      <JsonLd
        nodes={[
          breadcrumbLd([{ name: 'Shops by area' }]),
          itemListLd('TASMAC shops by area in Tamil Nadu', list.map((a) => ({ name: `TASMAC near ${tidy(a.taluk)}, ${tidy(a.district)}`, path: areaPath(a) }))),
        ]}
      />
      <Crumb items={[{ href: '/shops', label: lang === 'ta' ? 'கடைகள்' : 'Shops' }, { label: text.h1 }]} />
      <section className="pb-6">
        <h1 className="h1" style={{ fontSize: 'clamp(30px, 8vw, 64px)' }}>{text.h1}</h1>
        <p className="t-md dim measure mt-3">{text.lede}</p>
        <div className="row g-2 wrap mt-4">
          <Link href="/shops" className="chip">{lang === 'ta' ? 'கடைகள் வரைபடம், என் இடம்' : 'Shop map with Locate me'}</Link>
          <Link href="/elite" className="chip">{lang === 'ta' ? 'எலைட் கடைகள்' : 'Elite shops'}</Link>
        </div>
      </section>
      {groups.map((g, i) => (
        <section key={g[0].district_id} className="section">
          <SectionHead
            n={String(i + 1).padStart(2, '0')}
            title={districtName(g[0])}
            right={<Link href={`/districts/${g[0].district_id}`} className="link-ox t-sm">{count(g.reduce((s, a) => s + a.shops, 0))}</Link>}
          />
          <div className="row g-2 wrap">
            {g.map((a) => (
              <Link key={a.taluk_id} href={areaPath(a)} className="chip">
                {lang === 'ta' ? L('taluk', a.taluk_id, a.taluk) : tidy(a.taluk)} · {count(a.shops)}
              </Link>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
