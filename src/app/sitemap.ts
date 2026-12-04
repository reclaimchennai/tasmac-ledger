import type { MetadataRoute } from 'next';
import { STATIC_PAGES, dynamicPaths } from '@/lib/agent-index';
import { SITE } from '@/lib/public-api-urls';

export const dynamic = 'force-dynamic';
export const revalidate = 3600;

/** Every page (about 11,000). Each also has a Markdown twin at <path>.md. */
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    ...STATIC_PAGES.map((p) => ({ url: SITE + p.path, lastModified: now, changeFrequency: 'hourly' as const, priority: p.path === '/' ? 1 : 0.8 })),
    ...dynamicPaths().map((p) => ({ url: SITE + p, changeFrequency: 'daily' as const, priority: 0.4 })),
  ];
}
