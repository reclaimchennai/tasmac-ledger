'use client';

/**
 * The TASMAC price index on /db: what the same bottles cost month by month since
 * the 10 Sep 2012 MRP list (= 100), beside Tamil Nadu's consumer prices, the real
 * price after inflation, each drink's own index, the five rises, the best-selling
 * quarter and what the rises did to TASMAC's Deepavali takings.
 *
 * Colour: the index is crimson (the price story across the site and the posters),
 * Tamil Nadu's consumer prices are ink, its pan, tobacco and intoxicants index is
 * plum. Category colours appear only on the by-drink bars.
 */
import { useState } from 'react';
import { Card, TipRow, barPath, niceTicks, useTip, useWidth, type CardText } from './kit';
import { Columns } from './charts';
import { LiftBars, Stat } from './festival';
import { CATEGORY_COLOR } from '@/lib/format';
import type { IndexStrings } from '@/lib/strings-index';
import type { PriceIndexDTO } from '@/lib/price-index';

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));
const pct = (v: number) => `${Math.abs(Math.round(v * 100))}%`;
const share = (v: number) => `${v < 0.01 ? (v * 100).toFixed(1) : Math.round(v * 100)}%`;
const signed = (v: number) => `${v >= 0 ? '+' : '−'}${Math.abs(Math.round(v * 100))}%`;

interface Line { key: string; label: string; color: string; values: (number | null)[]; dash?: string; width?: number }

export function PriceIndexCards({ data, I, text, catLabels }: { data: PriceIndexDTO; I: IndexStrings; text: CardText; catLabels: Record<string, string> }) {
  const ms = data.months;
  const n = ms.length;
  const monLabel = (m: string) => `${I.mon[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;
  const now = data.all[n - 1];
  const years = (n - 1) / 12;
  const cagr = Math.pow(now / 100, 1 / years) - 1;
  const lastCpi = data.cpi_general.reduce<number>((acc, v, i) => (v != null ? i : acc), 0);
  const real = data.all.map((v, i) => (data.cpi_general[i] != null ? (v / (data.cpi_general[i] as number)) * 100 : null));

  const lines: Line[] = [
    { key: 'tasmac', label: I.l_tasmac, color: 'var(--fest)', values: data.all, width: 3 },
    { key: 'cpi', label: I.l_cpi, color: 'var(--ink)', values: data.cpi_general, dash: '6 5' },
    { key: 'pti', label: I.l_pti, color: 'var(--plum)', values: data.cpi_pti, dash: '1 5' },
  ];
  const steps = data.steps.filter((s) => s.change > 0);

  const cats = Object.keys(data.cats)
    .map((c) => ({ key: c, label: `${catLabels[c] ?? c} · ${share(data.weights[c] ?? 0)}`, value: data.cats[c][n - 1] / 100 - 1, color: CATEGORY_COLOR[c] ?? 'var(--ink-3)' }))
    .sort((a, b) => b.value - a.value);

  // the quarter: one column per price it has had
  const qp: { m: string; p: number }[] = [];
  data.quarter.price.forEach((p, i) => { if (p != null && (!qp.length || qp[qp.length - 1].p !== p)) qp.push({ m: ms[i], p }); });

  // Deepavali at 2015 prices
  const dv = data.deepavali;
  const b15 = dv.find((d) => d.year === 2015)?.index ?? dv[0]?.index ?? 100;
  const dvr = dv.map((d) => ({ ...d, vol: d.rev_cr / (d.index / b15) }));
  const d0 = dvr[0], d1 = dvr[dvr.length - 1], d19 = dvr.find((d) => d.year === 2019);
  const cr = (v: number) => `₹${Math.round(v)} ${I.crore}`;

  const realNow = real[lastCpi] as number;
  const cmp = Math.abs(realNow - 100) < 0.5 ? I.real_same : fill(realNow > 100 ? I.real_above : I.real_below, { pct: pct(realNow / 100 - 1) });

  return (
    <>
      <Card
        id="idx-main" wide kicker={I.kicker} title={I.t} sub={I.s} text={text}
        legend={lines.map((l) => ({ key: l.key, label: l.label, color: l.color, shape: 'line' as const }))}
        table={{ head: [I.col_month, I.col_index, I.col_cpi, I.col_pti], rows: ms.map((m, i) => [monLabel(m), data.all[i].toFixed(1), data.cpi_general[i]?.toFixed(1) ?? '–', data.cpi_pti[i]?.toFixed(1) ?? '–']).reverse() }}
      >
        <div className="db-eves" style={{ marginBottom: 14 }}>
          <Stat label={I.st_now} value={now.toFixed(1)} sub={I.st_nowSub} />
          <Stat label={I.st_rise} value={signed(now / 100 - 1)} sub={fill(I.st_riseSub, { pct: `${(cagr * 100).toFixed(1)}%` })} />
          <Stat label={I.st_hikes} value={String(steps.length)} sub={I.st_hikesSub} />
          <Stat label={I.st_cpi} value={signed((data.cpi_general[lastCpi] as number) / 100 - 1)} sub={fill(I.st_cpiSub, { month: monLabel(ms[lastCpi]) })} />
        </div>
        <IndexLines months={ms} lines={lines} marks={steps.map((s) => ({ m: s.month, label: signed(s.change) }))} monLabel={monLabel} height={300} />
      </Card>

      <Card
        id="idx-real" kicker={I.real_k} title={I.real_t} sub={I.real_s} text={text}
        table={{ head: [I.col_month, I.col_real], rows: ms.map((m, i) => [monLabel(m), real[i]?.toFixed(1) ?? '–']).reverse() }}
      >
        <IndexLines months={ms} lines={[{ key: 'real', label: I.l_real, color: 'var(--fest)', values: real, width: 2.5 }]} monLabel={monLabel} height={220} base={100} />
        <p className="t-sm dim-2" style={{ marginTop: 8 }}>{fill(I.real_note, { month: monLabel(ms[lastCpi]), v: realNow.toFixed(0), cmp })}</p>
      </Card>

      <Card
        id="idx-cats" kicker={I.cats_k} title={I.cats_t} sub={I.cats_s} text={text}
        table={{ head: [I.col_drink, I.col_change, I.col_share], rows: cats.map((c) => [catLabels[c.key] ?? c.key, signed(c.value), share(data.weights[c.key] ?? 0)]) }}
      >
        <LiftBars rows={cats} />
      </Card>

      <Card
        id="idx-steps" kicker={I.steps_k} title={I.steps_t} sub={I.steps_s} text={text} snap={false}
        table={{ head: [I.col_month, I.col_step, I.col_what], rows: steps.map((s) => [monLabel(s.month), signed(s.change), I.notes[s.month] ?? '']) }}
      >
        <ol className="db-steps">
          {steps.map((s) => (
            <li key={s.month}>
              <span className="db-steps-m">{monLabel(s.month)}</span>
              <b className="db-steps-v">{signed(s.change)}</b>
              <span className="t-sm dim-2">{I.notes[s.month] ?? ''}</span>
            </li>
          ))}
        </ol>
      </Card>

      <Card
        id="idx-quarter" kicker={I.q_k} title={I.q_t} sub={fill(I.q_s, { name: data.quarter.name })} text={text}
        table={{ head: [I.col_month, I.col_price], rows: qp.map((q) => [monLabel(q.m), `₹${q.p}`]) }}
      >
        <Columns items={qp.map((q) => ({ key: q.m, label: monLabel(q.m), value: q.p }))} fmt={(v) => `₹${v}`} color="var(--fest)" height={220} />
      </Card>

      {dvr.length > 1 ? (
        <Card
          id="idx-deepavali" wide kicker={I.dv_k} title={I.dv_t} sub={I.dv_s} text={text}
          legend={[{ key: 'v', label: I.dv_vol, color: 'var(--fest)' }, { key: 'p', label: I.dv_price, color: 'var(--fseq-1)' }]}
          table={{ head: [I.col_year, I.col_takings, I.col_at2015], rows: dvr.map((d) => [d.year, cr(d.rev_cr), cr(d.vol)]) }}
        >
          <SplitCols rows={dvr} cr={cr} />
          <p className="t-sm dim-2" style={{ marginTop: 8 }}>
            {fill(I.dv_note, {
              y1: d1.year, r: pct(d1.rev_cr / d0.rev_cr - 1), p: pct(d1.index / d0.index - 1),
              v: pct(d1.vol / d0.vol - 1), v19: d19 ? pct(d1.vol / d19.vol - 1) : '',
            })}
          </p>
          <p className="t-sm dim-2" style={{ marginTop: 6 }}>{I.foot}</p>
        </Card>
      ) : null}
    </>
  );
}

/** Monthly lines on one scale, year ticks, the rises marked above the index. */
function IndexLines({ months, lines, marks = [], monLabel, height, base }: {
  months: string[]; lines: Line[]; marks?: { m: string; label: string }[]; monLabel: (m: string) => string; height: number; base?: number;
}) {
  const [ref, W] = useWidth<HTMLDivElement>(720);
  const tip = useTip();
  const [hover, setHover] = useState<number | null>(null);
  const n = months.length;
  const top = marks.length ? 26 : 12, bottom = 26, left = 40, right = 10;
  const iw = Math.max(10, W - left - right), ih = height - top - bottom;
  const vals = lines.flatMap((l) => l.values.filter((v): v is number => v != null));
  const lo = Math.floor(Math.min(...vals) / 10) * 10;
  const ticks = niceTicks(Math.max(...vals) - lo).map((t) => t + lo);
  const hi = ticks[ticks.length - 1];
  const x = (i: number) => left + (i / Math.max(1, n - 1)) * iw;
  const y = (v: number) => top + ih - ((v - lo) / (hi - lo)) * ih;
  const path = (vs: (number | null)[]) => {
    let d = '', on = false;
    vs.forEach((v, i) => {
      if (v == null) { on = false; return; }
      d += `${on ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
      on = true;
    });
    return d;
  };
  const every = W < 520 ? 4 : 2;
  const yt = months.map((m, i) => [m, i] as const).filter(([m]) => m.endsWith('-01') && Number(m.slice(0, 4)) % every === 0);
  return (
    <div ref={ref} className="db-chart">
      <svg className="db-svg" width={W} height={height} role="img">
        {ticks.map((t) => (
          <g key={t}>
            <line className="db-gl" x1={left} x2={W - right} y1={y(t)} y2={y(t)} />
            <text className="db-axis" x={left - 6} y={y(t) + 4} textAnchor="end" fontSize={11}>{t}</text>
          </g>
        ))}
        {base != null && base > lo && base < hi ? <line x1={left} x2={W - right} y1={y(base)} y2={y(base)} stroke="var(--ink-3)" strokeWidth={1} /> : null}
        {lines.slice().reverse().map((l) => (
          <path key={l.key} d={path(l.values)} fill="none" stroke={l.color} strokeWidth={l.width ?? 2} strokeDasharray={l.dash} strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {marks.map((mk) => {
          const i = months.indexOf(mk.m);
          if (i < 0) return null;
          return <text key={mk.m} className="db-val" x={x(i)} y={Math.min(y(lines[0].values[i] as number) - 8, top + ih)} textAnchor="middle" fontSize={11}>{mk.label}</text>;
        })}
        {yt.map(([m, i]) => (
          <text key={m} className="db-axis" x={x(i)} y={height - 8} textAnchor="middle" fontSize={11}>{m.slice(0, 4)}</text>
        ))}
        <line className="db-base" x1={left} x2={W - right} y1={top + ih} y2={top + ih} />
        {hover != null ? (
          <>
            <line className="db-cross" x1={x(hover)} x2={x(hover)} y1={top} y2={top + ih} />
            {lines.map((l) => (l.values[hover] != null ? <circle key={l.key} cx={x(hover)} cy={y(l.values[hover] as number)} r={4} fill={l.color} className="db-ring" /> : null))}
          </>
        ) : null}
        <rect
          x={left} y={top} width={iw} height={ih} fill="transparent"
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const i = Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1))));
            setHover(i);
            tip.show(e, (
              <>
                <div className="db-tip-h">{monLabel(months[i])}</div>
                {lines.map((l) => <TipRow key={l.key} color={l.color} label={l.label} value={l.values[i] != null ? (l.values[i] as number).toFixed(1) : '–'} />)}
              </>
            ));
          }}
          onPointerLeave={() => { setHover(null); tip.hide(); }}
        />
      </svg>
    </div>
  );
}

/** Deepavali takings a day, split into the same bottles at 2015 prices and what price added. */
function SplitCols({ rows, cr }: { rows: { year: number; rev_cr: number; vol: number }[]; cr: (v: number) => string }) {
  const [ref, W] = useWidth<HTMLDivElement>(480);
  const tip = useTip();
  const height = 230, top = 22, bottom = 24;
  const ih = height - top - bottom;
  const band = W / rows.length;
  const bw = Math.min(30, band * 0.62);
  const max = Math.max(...rows.map((r) => r.rev_cr));
  const h = (v: number) => (v / max) * ih;
  const showVals = band >= 34;
  return (
    <div ref={ref} className="db-chart">
      <svg className="db-svg" width={W} height={height} role="img">
        {rows.map((r, i) => {
          const cx = band * i + band / 2, x0 = cx - bw / 2;
          const hv = h(r.vol), ht = h(r.rev_cr);
          return (
            <g key={r.year} onPointerMove={(e) => tip.show(e, (
              <>
                <div className="db-tip-h">{r.year}</div>
                <TipRow color="var(--fest)" label="2015" value={cr(r.vol)} />
                <TipRow color="var(--fseq-1)" label="+" value={cr(r.rev_cr - r.vol)} />
                <TipRow label="=" value={cr(r.rev_cr)} strong />
              </>
            ))} onPointerLeave={tip.hide}>
              <rect x={band * i} y={0} width={band} height={height} fill="transparent" />
              <rect x={x0} y={top + ih - hv} width={bw} height={hv} fill="var(--fest)" />
              {ht - hv > 1 ? <path d={barPath(x0, top + ih - ht, bw, ht - hv - 2, 'up')} fill="var(--fseq-1)" /> : null}
              {showVals ? <text className="db-val" x={cx} y={top + ih - ht - 6} textAnchor="middle" fontSize={11}>{Math.round(r.rev_cr)}</text> : null}
              <text className="db-axis" x={cx} y={height - 8} textAnchor="middle" fontSize={11}>{band < 40 ? `’${String(r.year).slice(2)}` : r.year}</text>
            </g>
          );
        })}
        <line className="db-base" x1={0} x2={W} y1={top + ih} y2={top + ih} />
      </svg>
    </div>
  );
}
