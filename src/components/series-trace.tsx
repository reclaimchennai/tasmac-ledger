'use client';

import { useEffect, useRef, useState } from 'react';
import { SectionHead, Trace } from '@/components/ui';

/**
 * A stock trace fetched once it is near the viewport. The section stays out of
 * the document until there is something to draw, so a bottling with too few
 * readings shows nothing rather than an empty frame.
 */
export function SeriesSection({
  src, n, title, note, height = 110,
}: { src: string; n: string; title: string; note: string; height?: number }) {
  const [points, setPoints] = useState<number[] | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let done = false;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || done) return;
      done = true;
      io.disconnect();
      fetch(src).then((r) => (r.ok ? r.json() : { points: [] })).then((j) => setPoints(j.points ?? [])).catch(() => setPoints([]));
    }, { rootMargin: '400px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [src]);

  if (points && points.length <= 2) return null;
  return (
    <section className="section" ref={box}>
      <SectionHead n={n} title={title} note={points ? note.replace('{n}', String(points.length)) : undefined} />
      {points ? <Trace points={points} height={height} /> : <div style={{ minHeight: height }} />}
    </section>
  );
}
