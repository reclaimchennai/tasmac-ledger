import { NextResponse } from 'next/server';
import { skuSeries } from '@/lib/queries';

export const dynamic = 'force-dynamic';

/**
 * A bottling's statewide stock trace, for the chart on its page. Kept out of the
 * page's own render because on a cold disk it can take seconds, and nothing a
 * reader or a search engine needs first should wait on a sparkline.
 */
export async function GET(req: Request) {
  const id = Number(new URL(req.url).searchParams.get('sku'));
  if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: 'sku required' }, { status: 400 });
  const points = skuSeries(id, 96).map((p) => p.units);
  return NextResponse.json({ points }, { headers: { 'Cache-Control': 'public, max-age=300' } });
}
