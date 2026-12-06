import type { MetadataRoute } from 'next';
import { STATIC_PAGES, dynamicPaths } from '@/lib/agent-index';
import { categories } from '@/lib/queries';
import { SITE } from '@/lib/public-api-urls';

export const dynamic = 'force-dynamic';
export const revalidate = 3600;

/**
 * Every canonical page (about 11,000). Each also has a Markdown twin at <path>.md.
 * Stock, and so every shop, bottling and brand page, changes with each 20-minute
 * sweep, so `lastModified` is honest for all of them. The per-drink price lists
 * and brand lists are listed too: they carry their own titles ("Rum brands in
 * Tamil Nadu") and are among the most searched pages.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const cats = categories();
  return [
    ...STATIC_PAGES.map((p) => ({ url: SITE + p.path, lastModified: now, changeFrequency: 'hourly' as const, priority: p.path === '/' ? 1 : 0.8 })),
    ...cats.flatMap((c) => [
      { url: `${SITE}/catalogue?c=${c}`, lastModified: now, changeFrequency: 'daily' as const, priority: 0.7 },
      { url: `${SITE}/brands?c=${c}`, lastModified: now, changeFrequency: 'daily' as const, priority: 0.7 },
    ]),
    ...dynamicPaths().map((p) => ({ url: SITE + p, lastModified: now, changeFrequency: 'daily' as const, priority: p.startsWith('/types/') ? 0.8 : 0.5 })),
  ];
}
