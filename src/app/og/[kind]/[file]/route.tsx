import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { brand, sku } from '@/lib/queries';
import { categoryName, rupees, sizeText, tidy } from '@/lib/seo';

/**
 * Share cards, 1200 by 630 PNG, one per bottling (/og/sku/<id>.png) and one per
 * brand (/og/brand/<id>.png). They are the pages' og:image and the Product image
 * in their structured data, so search results and shared links show the name,
 * size and today's MRP.
 *
 * Each card costs one indexed lookup (`sku()` or `brand()`, a few ms) and a
 * render of about 100 ms, so a rendered card is kept in memory for three hours
 * and the response is cacheable for six. Text is English (names are searched in
 * English), set in Noto Sans, which has the rupee sign. Copy rule, no colons and
 * no em dashes.
 */

export const dynamic = 'force-dynamic';

const W = 1200;
const H = 630;
const TTL = 3 * 3600_000;
const PAPER = '#f2ede1';
const INK = '#17140f';
const INK2 = '#4a4336';
const INK3 = '#7c7361';
const OX = '#7d1f2a';
const RULE = '#ded5c1';

let fonts: { name: string; data: Buffer; weight: 400 | 700; style: 'normal' }[] | null = null;
function loadFonts() {
  if (!fonts) {
    const dir = join(process.cwd(), 'assets', 'fonts');
    fonts = [
      { name: 'Noto Sans', data: readFileSync(join(dir, 'NotoSans-Regular.ttf')), weight: 400, style: 'normal' },
      { name: 'Noto Sans', data: readFileSync(join(dir, 'NotoSans-Bold.ttf')), weight: 700, style: 'normal' },
    ];
  }
  return fonts;
}

const cache = new Map<string, { at: number; png: Buffer }>();

const today = () =>
  new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
const n = (x: number) => Math.round(x).toLocaleString('en-IN');

interface Card { kicker: string; name: string; sub: string; price: string; priceNote: string; reach: string }

function cardFor(kind: string, id: number): Card | null {
  if (kind === 'sku') {
    const s = sku(id);
    if (!s) return null;
    return {
      kicker: categoryName(s.category).toUpperCase(),
      name: tidy(s.product_name),
      sub: [sizeText(s.unit_name), tidy(s.supplier_name)].filter(Boolean).join(' · '),
      price: s.mrp ? rupees(s.mrp) : 'No MRP',
      priceNote: s.mrp ? `MRP at TASMAC, Tamil Nadu, ${today()}` : 'Not on the current TASMAC price list',
      reach: s.shops_stocking ? `In stock at ${n(s.shops_stocking)} shops` : s.delisted ? 'No longer listed' : 'Not in stock now',
    };
  }
  if (kind === 'brand') {
    const b = brand(id);
    if (!b) return null;
    const ranged = b.min_mrp && b.max_mrp && b.min_mrp !== b.max_mrp;
    return {
      kicker: categoryName(b.categories?.split(',')[0]).toUpperCase(),
      name: tidy(b.name),
      sub: [`${b.variants} ${b.variants === 1 ? 'size' : 'sizes'}`, tidy(b.supplier_name)].filter(Boolean).join(' · '),
      price: b.min_mrp ? (ranged ? `${rupees(b.min_mrp)} to ${rupees(b.max_mrp)}` : rupees(b.min_mrp)) : 'No MRP',
      priceNote: `MRP at TASMAC, Tamil Nadu, ${today()}`,
      reach: b.shops_stocking ? `In stock at up to ${n(b.shops_stocking)} shops` : 'Not in stock now',
    };
  }
  return null;
}

function nameSize(name: string) {
  if (name.length <= 18) return 92;
  if (name.length <= 28) return 76;
  if (name.length <= 42) return 62;
  return 50;
}

async function render(c: Card): Promise<Buffer> {
  const priceSize = c.price.length > 12 ? 84 : 120;
  const img = new ImageResponse(
    (
      <div style={{ width: W, height: H, display: 'flex', flexDirection: 'column', background: PAPER, color: INK, padding: '56px 64px', fontFamily: 'Noto Sans' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: `2px solid ${RULE}`, paddingBottom: 22 }}>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <div style={{ width: 22, height: 22, background: OX, marginRight: 14 }} />
            <div style={{ fontSize: 26, fontWeight: 700, letterSpacing: 4 }}>TASMAC LEDGER</div>
          </div>
          <div style={{ fontSize: 24, color: OX, letterSpacing: 3, fontWeight: 700 }}>{c.kicker}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', marginTop: 36, flexGrow: 1 }}>
          <div style={{ fontSize: nameSize(c.name), fontWeight: 700, lineHeight: 1.05, maxWidth: 1070 }}>{c.name}</div>
          <div style={{ fontSize: 34, color: INK2, marginTop: 18 }}>{c.sub}</div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ fontSize: priceSize, fontWeight: 700, color: OX, lineHeight: 1 }}>{c.price}</div>
            <div style={{ fontSize: 26, color: INK2, marginTop: 12 }}>{c.priceNote}</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
            <div style={{ fontSize: 28, color: INK, fontWeight: 700 }}>{c.reach}</div>
            <div style={{ fontSize: 24, color: INK3, marginTop: 10 }}>tasmac.reclaimchennai.city</div>
          </div>
        </div>
      </div>
    ),
    { width: W, height: H, fonts: loadFonts() },
  );
  return Buffer.from(await img.arrayBuffer());
}

export async function GET(_req: Request, { params }: { params: Promise<{ kind: string; file: string }> }) {
  const { kind, file } = await params;
  const m = /^(\d{1,7})\.png$/.exec(file);
  if (!m || (kind !== 'sku' && kind !== 'brand')) return new Response('Not found', { status: 404 });
  const id = Number(m[1]);
  const key = `${kind}:${id}`;
  let png = cache.get(key);
  if (!png || Date.now() - png.at > TTL) {
    const c = cardFor(kind, id);
    if (!c) return new Response('Not found', { status: 404 });
    png = { at: Date.now(), png: await render(c) };
    if (cache.size >= 400) cache.delete(cache.keys().next().value!);
    cache.set(key, png);
  }
  return new Response(new Uint8Array(png.png), {
    headers: {
      'Content-Type': 'image/png',
      'Content-Length': String(png.png.length),
      'Cache-Control': 'public, max-age=21600, stale-while-revalidate=86400',
      'Access-Control-Allow-Origin': '*',
    },
  });
}
