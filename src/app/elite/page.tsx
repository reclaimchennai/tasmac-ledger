import Link from 'next/link';
import type { Metadata } from 'next';
import { eliteList, eliteShops, type EliteRow } from '@/lib/queries';
import { Crumb, SectionHead } from '@/components/ui';
import { LazyRows } from '@/components/lazy';
import { count, size } from '@/lib/format';
import { page as i18n } from '@/lib/i18n';
import { JsonLd, breadcrumbLd, categoryName, itemListLd, seo, tidy } from '@/lib/seo';
import { eliteText } from '@/lib/seo-lists';

export const dynamic = 'force-dynamic';

const ORDER = ['WHISKY', 'WINE', 'BEER', 'VODKA', 'GIN', 'RUM', 'BRANDY', 'OTHER'];

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await i18n();
  return seo({ ...eliteText(lang), lang, path: '/elite' });
}

/**
 * The TASMAC Elite price list: the imported and premium range Elite shops carry,
 * by drink, cheapest first, with how many Elite shops hold each bottling now,
 * then the Elite shops themselves. Built for the "tasmac elite price list"
 * searches, which had no page of their own.
 */
export default async function Elite() {
  const { lang, t, L } = await i18n();
  const text = eliteText(lang);
  const rows = eliteList();
  const shops = eliteShops();
  const ta = lang === 'ta';

  const byCat = new Map<string, EliteRow[]>();
  for (const r of rows) {
    const c = r.category ?? 'OTHER';
    byCat.set(c, [...(byCat.get(c) ?? []), r]);
  }
  const cats = [...byCat.keys()].sort((a, b) => (ORDER.indexOf(a) + 99) % 99 - (ORDER.indexOf(b) + 99) % 99);
  const catLabel = (c: string) => t(`category.${c}` as 'category.BEER') ?? categoryName(c, lang);

  return (
    <>
      <JsonLd
        nodes={[
          breadcrumbLd([{ name: 'Price list', path: '/catalogue' }, { name: 'TASMAC Elite' }]),
          itemListLd('TASMAC Elite price list', rows.slice(0, 200).map((r) => ({
            name: `${tidy(r.product_name)} ${r.unit_name ?? ''} ₹${r.mrp}`.trim(), path: `/catalogue/${r.sku_id}`,
          }))),
        ]}
      />
      <Crumb items={[{ href: '/catalogue', label: t('nav.catalogue') }, { label: ta ? 'எலைட்' : 'Elite' }]} />

      <section className="pt-2 pb-4">
        <SectionHead
          as="h1"
          title={text.h1}
          note={ta ? `${count(rows.length)} வகைகள் · ${count(shops.length)} கடைகள்` : `${count(rows.length)} bottlings · ${count(shops.length)} shops`}
        />
        <p className="t-sm dim measure mb-4">{text.lede}</p>
        <div className="chip-row">
          {cats.map((c) => (
            <a key={c} href={`#${c.toLowerCase()}`} className="chip">
              {catLabel(c)} <span className="dim-2">{byCat.get(c)!.length}</span>
            </a>
          ))}
          <a href="#shops" className="chip">{ta ? 'எலைட் கடைகள்' : 'Elite shops'}</a>
        </div>
      </section>

      {cats.map((c, i) => {
        const list = byCat.get(c)!;
        return (
          <section key={c} id={c.toLowerCase()} className="section">
            <SectionHead
              n={String(i + 1).padStart(2, '0')}
              title={ta ? `${catLabel(c)} எலைட் விலைப் பட்டியல்` : `Elite ${catLabel(c).toLowerCase()} price list`}
              note={ta ? `${count(list.length)} வகைகள், மலிவானவை முதலில்` : `${count(list.length)} bottlings, cheapest first`}
            />
            <div className="wrap-x">
              <table className="ledger">
                <thead>
                  <tr>
                    <th>{t('col.product')}</th>
                    <th>{t('col.size')}</th>
                    <th className="r">{t('col.mrp')}</th>
                    <th className="r">{ta ? 'எலைட் கடைகளில்' : 'At Elite shops'}</th>
                  </tr>
                </thead>
                <tbody>
                  <LazyRows colSpan={4} initial={60} step={60} label={ta ? 'மேலும்' : 'More'}>
                    {list.map((r) => (
                      <tr key={r.sku_id}>
                        <td>
                          <Link href={`/catalogue/${r.sku_id}`} className="link-ox t-sm">{L('sku', r.sku_id, r.product_name)}</Link>
                        </td>
                        <td className="num t-sm">{size(r.unit_name, lang)}</td>
                        <td className="r num med">₹{r.mrp.toLocaleString('en-IN')}</td>
                        <td className="r num dim">{r.elite_shops || '0'}</td>
                      </tr>
                    ))}
                  </LazyRows>
                </tbody>
              </table>
            </div>
          </section>
        );
      })}

      <section id="shops" className="section">
        <SectionHead
          n={String(cats.length + 1).padStart(2, '0')}
          title={ta ? 'டாஸ்மாக் எலைட் கடைகள்' : 'TASMAC Elite shops'}
          note={ta ? `${count(shops.length)} கடைகள், மாவட்ட வாரியாக` : `${count(shops.length)} shops, by district`}
        />
        <div className="wrap-x">
          <table className="ledger">
            <thead>
              <tr>
                <th>{t('col.shop')}</th>
                <th>{t('col.district')}</th>
                <th className="only-wide">{t('col.where')}</th>
              </tr>
            </thead>
            <tbody>
              {shops.map((s) => (
                <tr key={s.shop_no}>
                  <td><Link href={`/shops/${s.shop_no}`} className="link-ox num">#{s.shop_no}</Link></td>
                  <td className="t-sm">
                    {s.district_id ? <Link href={`/districts/${s.district_id}`}>{L('district', s.district_id, s.district)}</Link> : null}
                    {s.taluk ? <span className="dim-2"> · {L('taluk', s.taluk_id, s.taluk)}</span> : null}
                  </td>
                  <td className="t-sm dim only-wide">{s.address?.replace(/\s+/g, ' ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
