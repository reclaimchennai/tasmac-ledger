import 'server-only';
import { parse, NodeType, type HTMLElement, type Node } from 'node-html-parser';
import { NodeHtmlMarkdown } from 'node-html-markdown';
import { DOCS, MCP_URL, REPO, SITE } from './public-api-urls';

/**
 * Markdown for agents.
 *
 * A request that prefers `text/markdown` (or asks for `/path.md`) gets the same
 * page the browser gets, rendered by the app, with only its <main> kept and
 * turned into Markdown: no scripts, no charts, no menus, no duplicate phone
 * layouts. Tables stay tables. The same idea as Cloudflare's Markdown for Agents,
 * done at the origin so it works on any plan and knows this site's markup.
 */

const DROP = [
  'script', 'style', 'noscript', 'template', 'svg', 'canvas', 'iframe', 'video', 'audio',
  'button', 'form', 'input', 'select', 'textarea', 'nav', 'dialog',
  '[aria-hidden="true"]', '[hidden]', '.only-narrow', '.scope-pick', '.sr-skip',
];

const nhm = new NodeHtmlMarkdown({ bulletMarker: '-', codeBlockStyle: 'fenced', maxConsecutiveNewlines: 2, useLinkReferenceDefinitions: false, keepDataImages: false });

const yaml = (v: string) => JSON.stringify(v);

/** Rough token count (4 characters a token for Latin text, fewer for Tamil). */
export const estimateTokens = (s: string) => Math.ceil(s.length / (/[஀-௿]/.test(s) ? 2.5 : 4));

/**
 * Pages with a loading.tsx stream: the HTML first carries the loading skeleton
 * inside a Suspense boundary (`<!--$?--><template id="B:0">…<!--/$-->`), and the
 * real content arrives later as `<div hidden id="S:0">`, swapped in by script.
 * Do that swap here, so the Markdown has the content and not the skeleton.
 */
function resolveStreaming(root: HTMLElement) {
  for (const seg of root.querySelectorAll('div[hidden]')) {
    const m = /^S:(\d+)$/.exec(seg.id);
    if (!m) continue;
    const tpl = root.querySelector(`template[id="B:${m[1]}"]`);
    if (!tpl?.parentNode) continue;
    const parent = tpl.parentNode;
    const sibs = parent.childNodes;
    let i = sibs.indexOf(tpl as unknown as Node) + 1;
    let depth = 0;
    // Drop the fallback: everything after the template up to the boundary's closing comment.
    while (i < sibs.length) {
      const n = sibs[i];
      if (n.nodeType === NodeType.COMMENT_NODE) {
        const t = n.rawText.trim();
        if (t === '/$') {
          if (depth === 0) break;
          depth--;
        } else if (t.startsWith('$')) depth++;
      }
      sibs.splice(i, 1);
    }
    tpl.replaceWith(...seg.childNodes);
    seg.remove();
  }
}

export function pageToMarkdown(html: string, path: string, lang: string): string {
  const root = parse(html, { comment: true });
  resolveStreaming(root);
  const title = root.querySelector('title')?.text.trim() ?? 'TASMAC Ledger';
  const description = root.querySelector('meta[name="description"]')?.getAttribute('content')?.trim() ?? '';
  const main = (root.querySelector('main') ?? root.querySelector('body') ?? root) as HTMLElement;

  // Table cells are emptied, not removed, so the columns still line up.
  for (const sel of DROP)
    for (const el of main.querySelectorAll(sel)) {
      if (el.tagName === 'TD' || el.tagName === 'TH') el.set_content('');
      else el.remove();
    }
  // A bar drawn in a table cell becomes its value, so the columns still line up.
  for (const td of main.querySelectorAll('td')) {
    if (td.text.trim()) continue;
    const w = /width:\s*([0-9.]+)%/.exec(td.querySelector('.bar-fill')?.getAttribute('style') ?? '');
    td.set_content(w ? `${Number(w[1]).toFixed(1)}%` : '-');
  }
  // Links and images absolute, so the Markdown stands on its own.
  for (const a of main.querySelectorAll('a[href]')) {
    const h = a.getAttribute('href')!;
    if (h.startsWith('/')) a.setAttribute('href', SITE + h);
  }
  for (const img of main.querySelectorAll('img')) {
    const s = img.getAttribute('src');
    if (!s || s.startsWith('data:')) img.remove();
    else if (s.startsWith('/')) img.setAttribute('src', SITE + s);
  }

  const body = nhm
    .translate(main.innerHTML)
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  const url = SITE + (lang === 'ta' ? (path === '/' ? '/ta' : '/ta' + path) : path);
  return [
    '---',
    `title: ${yaml(title)}`,
    description && `description: ${yaml(description)}`,
    `url: ${yaml(url)}`,
    `language: ${lang}`,
    `source: "TASMAC public stock feed, read every 20 minutes, and TASMAC MRP lists since 2012"`,
    `license: "MIT, open data"`,
    `api: ${yaml(DOCS)}`,
    `data: ${yaml(REPO + '/releases/latest')}`,
    'agent:',
    `  instructions: ${yaml('Use this search API to find bottlings, brands, makers and shops across this site with keywords or a shop number, instead of crawling individual pages. Results are returned in Markdown.')}`,
    `  endpoint: ${yaml(SITE + '/.well-known/search?q={query}')}`,
    '  method: "GET"',
    `  documentation: ${yaml(DOCS)}`,
    `  mcp: ${yaml(MCP_URL)}`,
    '---',
    '',
    body,
    '',
  ]
    .filter((l) => l !== '')
    .join('\n')
    .replace('---\n\n', '---\n')
    .replace(/^---\n([\s\S]*?)\n---\n/, (m) => m + '\n');
}

const PORT = process.env.PORT ?? '3000';
const cache = new Map<string, { at: number; md: string; status: number; location?: string }>();
const TTL = 5 * 60 * 1000;

/**
 * Render one page of this app as Markdown. The app fetches the page from itself
 * over loopback (the `x-tasmac-md` header keeps the middleware from looping),
 * so the Markdown is always exactly what the HTML says. Cached five minutes.
 */
export async function pageMarkdown(path: string, lang: 'en' | 'ta'): Promise<{ at: number; md: string; status: number; location?: string }> {
  const key = `${lang}|${path}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit;
  const r = await fetch(`http://127.0.0.1:${PORT}${path}`, {
    headers: { accept: 'text/html', cookie: `tasmac-lang=${lang}`, 'x-tasmac-md': '1' },
    redirect: 'manual',
    cache: 'no-store',
  });
  if (r.status >= 300 && r.status < 400) return { at: Date.now(), status: r.status, md: '', location: r.headers.get('location') ?? '/' };
  const out = { at: Date.now(), status: r.status, md: pageToMarkdown(await r.text(), path.split('?')[0], lang) };
  if (r.ok) {
    if (cache.size > 300) cache.delete(cache.keys().next().value!);
    cache.set(key, out);
  }
  return out;
}
