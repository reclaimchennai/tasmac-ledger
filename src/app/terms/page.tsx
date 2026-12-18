import type { Metadata } from 'next';
import Link from 'next/link';
import { Legal } from '@/components/legal';
import { page as i18n } from '@/lib/i18n';
import { seo } from '@/lib/seo';
import { DOCS, REPO } from '@/lib/public-api-urls';

const LEDE = 'TASMAC Ledger is free to use, by people and by AI assistants, with no account. These terms cover the website, the REST API and the MCP server.';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await i18n();
  return seo({ title: 'Terms of use, TASMAC Ledger', description: LEDE, path: '/terms', lang });
}

const a = (href: string, text: string) => <a className="link-ox" href={href}>{text}</a>;

export default function Terms() {
  return (
    <Legal
      kicker="Terms"
      title="Terms of use"
      updated="18 December 2026"
      lede={LEDE}
      sections={[
        {
          h: 'What this is',
          p: [
            'TASMAC Ledger is an independent open data project by Reclaim Chennai. It is not run by or connected to TASMAC or the Government of Tamil Nadu.',
            'It does not sell, deliver or take orders for alcohol. It only shows prices, shops, stock and sales worked out from public data.',
          ],
        },
        {
          h: 'How far to trust the numbers',
          p: [
            <>Prices come from TASMAC{"'"}s published price lists and stock from TASMAC{"'"}s public feed, read every 20 minutes. Sales are worked out from falling stock, so they are estimates. Stock can be out of date, and a shop may be shut on the day. How it all works is on the <Link className="link-ox" href="/method">method page</Link>.</>,
            'The service is provided as it is, with no warranty. Check anything that matters with the shop or with TASMAC before you rely on it.',
          ],
        },
        {
          h: 'Fair use of the API and MCP server',
          p: [
            <>Keep to a few requests a second and cache what you fetch. For bulk work, download the files at {a(`${REPO}/releases/latest`, 'the releases page')} instead. We may slow down or block traffic that harms the service for others. The API guide is at {a(DOCS, 'api.reclaim.city/docs')}.</>,
          ],
        },
        {
          h: 'Reusing the data',
          p: [
            'The code is under the MIT licence. The data is free to reuse. Please credit TASMAC Ledger, Reclaim Chennai, with the page or API address, and TASMAC, TNGIS and MoSPI as the original publishers.',
          ],
        },
        {
          h: 'Alcohol',
          p: [
            'This service is for adults. The legal drinking age in Tamil Nadu is 21. Please drink responsibly and never drink and drive.',
          ],
        },
        {
          h: 'Liability and changes',
          p: [
            'As far as the law allows, Reclaim Chennai is not liable for any loss that comes from using TASMAC Ledger or from errors in its data.',
            'We may change these terms, or change or stop the service, at any time. The date above shows the last change. These terms are governed by the laws of India.',
          ],
        },
        {
          h: 'Contact',
          p: [<>Open an issue at {a(`${REPO}/issues`, 'github.com/reclaimchennai/tasmac-ledger')}. Privacy is covered on the <Link className="link-ox" href="/privacy">privacy page</Link>.</>],
        },
      ]}
    />
  );
}
