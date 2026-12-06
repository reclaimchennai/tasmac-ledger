'use client';

import { useTransition } from 'react';
import { LANGS, pathFor, type Lang } from '@/lib/i18n-shared';
import { TamilFlag, UnionFlag } from './flags';

/**
 * Language toggle.
 *
 * Two languages, so it is a toggle rather than a menu — one tap, no picker.
 * The choice is kept in a cookie, so links inside the site (which carry no
 * prefix) stay in the reader's language. Every page also has a Tamil address
 * under /ta/, rewritten by the middleware, so Tamil pages can be indexed and shared.
 */
export function LangSwitch({ lang }: { lang: Lang }) {
  const [pending, start] = useTransition();
  const other = LANGS.find((l) => l.code !== lang)!;

  return (
    <button
      className="chip lang-chip shrink-0"
      onClick={() =>
        start(() => {
          // One year, site-wide, and SameSite=Lax so it survives an ordinary
          // link in from elsewhere.
          document.cookie = `tasmac-lang=${other.code}; path=/; max-age=31536000; samesite=lax`;
          // Tamil pages also have their own addresses (/ta/...), which is what
          // search engines index; go to the other language's address, in full,
          // so the whole document (lang attribute, masthead) is rendered again.
          const { pathname, search, hash } = window.location;
          window.location.assign(pathFor(pathname, other.code) + search + hash);
        })
      }
      /*
        The flag is decoration; the label is the button. Without this the control
        announces as nothing at all, and a flag is a poor name for a language
        even when you can see it.
      */
      aria-label={other.label}
      title={other.label}
      data-pending={pending || undefined}
    >
      {other.code === 'en' ? <UnionFlag /> : <TamilFlag />}
    </button>
  );
}
