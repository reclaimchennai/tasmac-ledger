import { Crumb } from '@/components/ui';

/** A plain policy page: a title, a date and short sections. Same in both languages for now. */
export type LegalSection = { h: string; p: (string | React.ReactNode)[] };

export function Legal({ kicker, title, updated, lede, sections }: { kicker: string; title: string; updated: string; lede: string; sections: LegalSection[] }) {
  return (
    <>
      <Crumb items={[{ label: kicker }]} />
      <section className="pb-6">
        <div className="label ox mb-2">{kicker}</div>
        <h1 className="h1" style={{ fontSize: 'clamp(30px, 8vw, 56px)' }}>{title}</h1>
        <p className="t-md dim measure mt-3">{lede}</p>
        <p className="t-sm dim-2 mt-2">Last updated {updated}</p>
      </section>
      {sections.map((s) => (
        <section className="section measure" key={s.h}>
          <h2 className="h3">{s.h}</h2>
          {s.p.map((x, i) => <p className="t-md mt-2" key={i}>{x}</p>)}
        </section>
      ))}
    </>
  );
}
