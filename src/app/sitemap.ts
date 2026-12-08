import type { MetadataRoute } from 'next';
import { STATIC_PAGES, dynamicPaths } from '@/lib/agent-index';
import { categories } from '@/lib/queries';
import { pathFor } from '@/lib/i18n-shared';
import { SITE } from '@/lib/public-api-urls';

export const dynamic = 'force-dynamic';
export const revalidate = 3600;

/**
 * Every canonical page, in English and in Tamil (/ta/...), each entry naming its
 * other-language twin (hreflang), about 17,000 URLs. Each page also has a
 * Markdown twin at <path>.md.
 *
 * Stock, and so every shop, bottling and brand page, changes with each 20-minute
 * sweep, so `lastModified` is honest for all of them. The per-drink price lists
 * and brand lists are listed too: they carry their own titles ("Rum brands in
 * Tamil Nadu") and are among the most searched pages.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const cats = categories();
  const pages: { path: string; priority: number; changeFrequency: 'hourly' | 'daily' }[] = [
    ...STATIC_PAGES.map((p) => ({ path: p.path, priority: p.path === '/' ? 1 : 0.8, changeFrequency: 'hourly' as const })),
    ...cats.flatMap((c) => [
      { path: `/catalogue?c=${c}`, priority: 0.7, changeFrequency: 'daily' as const },
      { path: `/brands?c=${c}`, priority: 0.7, changeFrequency: 'daily' as const },
    ]),
    ...dynamicPaths().map((p) => ({ path: p, priority: p.startsWith('/types/') ? 0.8 : p.startsWith('/near/') ? 0.7 : 0.5, changeFrequency: 'daily' as const })),
  ];
  const url = (path: string, lang: 'en' | 'ta') => {
    const [p, q] = path.split('?');
    return SITE + pathFor(p, lang) + (q ? `?${q}` : '');
  };
  return pages.flatMap((p) => {
    const languages = { 'en-IN': url(p.path, 'en'), 'ta-IN': url(p.path, 'ta'), 'x-default': url(p.path, 'en') };
    return (['en', 'ta'] as const).map((lang) => ({
      url: url(p.path, lang),
      lastModified: now,
      changeFrequency: p.changeFrequency,
      priority: lang === 'en' ? p.priority : Math.max(0.3, p.priority - 0.1),
      alternates: { languages },
    }));
  });
}
