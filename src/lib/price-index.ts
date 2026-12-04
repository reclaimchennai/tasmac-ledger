import 'server-only';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { DB_PATH } from './db';

/**
 * The TASMAC price index, as posters/tindex.py writes it to data/tasmac-index.json
 * on every poster run: what the same bottles cost, month by month, from the
 * 10 Sep 2012 MRP list (= 100). The site only reads it.
 */
export interface PriceIndexDTO {
  months: string[];
  all: number[];
  cats: Record<string, number[]>;
  weights: Record<string, number>;
  quarter: { sku_id: number; product_line_id: number; name: string; price: (number | null)[] };
  cpi_general: (number | null)[];
  cpi_pti: (number | null)[];
  steps: { month: string; change: number; note: string }[];
  deepavali: { year: number; day: string; rev_cr: number; index: number }[];
  basket: { bottlings: number; since: string };
  built: string;
}

const g = globalThis as unknown as { __tasmacIndex?: { mtime: number; data: PriceIndexDTO | null } };

export function priceIndex(): PriceIndexDTO | null {
  const file = join(DB_PATH, '..', 'tasmac-index.json');
  let mtime = 0;
  try {
    mtime = statSync(file).mtimeMs;
  } catch {
    return null;
  }
  if (g.__tasmacIndex?.mtime === mtime) return g.__tasmacIndex.data;
  let data: PriceIndexDTO | null = null;
  try {
    data = JSON.parse(readFileSync(file, 'utf8')) as PriceIndexDTO;
  } catch {
    data = null;
  }
  g.__tasmacIndex = { mtime, data };
  return data;
}
