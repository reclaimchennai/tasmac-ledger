import { SectionHead } from '@/components/ui';

/**
 * Questions and answers, set as plain text so readers and search engines see the
 * same words. The page also passes the same items to `faqLd` (FAQPage).
 */
export function Faq({ n, title, items }: { n?: string; title: string; items: { q: string; a: string }[] }) {
  if (!items.length) return null;
  return (
    <section className="section">
      <SectionHead n={n} title={title} />
      <div className="col g-4 measure">
        {items.map((it) => (
          <div key={it.q}>
            <h3 className="h3">{it.q}</h3>
            <p className="t-md dim mt-2">{it.a}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
