import type { Metadata } from 'next';
import { Legal } from '@/components/legal';
import { page as i18n } from '@/lib/i18n';
import { seo } from '@/lib/seo';
import { MCP_URL, REPO } from '@/lib/public-api-urls';

const LEDE = 'TASMAC Ledger is a free, read only open data service by Reclaim Chennai. It is this website, a REST API and an MCP server that AI assistants can connect to. There are no accounts, no cookies, no advertising, and nothing is shared or sold.';

export async function generateMetadata(): Promise<Metadata> {
  const { lang } = await i18n();
  return seo({ title: 'Privacy, TASMAC Ledger', description: LEDE, path: '/privacy', lang });
}

const a = (href: string, text: string) => <a className="link-ox" href={href}>{text}</a>;

export default function Privacy() {
  return (
    <Legal
      kicker="Privacy"
      title="Privacy"
      updated="18 December 2026"
      lede={LEDE}
      sections={[
        {
          h: 'The website',
          p: [
            <>We count page views with our own copy of Umami, an open source analytics tool, on our own server. No cookies are set and no IP addresses are stored. If your browser sends Do Not Track or Global Privacy Control, nothing is counted. The details are in the {a('https://reclaimchennai.city/privacy.html', 'Reclaim Chennai privacy page')}.</>,
          ],
        },
        {
          h: 'The API, the MCP server and AI assistants',
          p: [
            <>The REST API and the MCP server at {MCP_URL} need no login and no key. When an AI assistant uses TASMAC Ledger as a connector, its company{"'"}s servers send the requests to us. We never see your conversation, your account with the assistant, or who you are.</>,
            'What you ask the tools for, such as a brand name, a place or a pair of coordinates, is used to answer that one request and is not logged or stored.',
            'For each request we count the address it went to (for the MCP server, only its address and not which tool was called), the status, the size, the time taken, the kind of app from its User-Agent, the referring site and the country. These are kept only as hourly totals.',
            'To count how many different clients use the service each day, the IP address and User-Agent are mixed with a random key that lives only in memory and is replaced every day. Neither is stored, and a client cannot be followed from one day to the next.',
            'Your assistant’s own privacy policy covers what it keeps of your conversation.',
          ],
        },
        {
          h: 'The Telegram bot',
          p: [
            'If you use our Telegram bot, it keeps your Telegram chat id, first name and username, the last location you shared with it, and the shops and bottles you saved, so it can answer you. Send /forget to the bot and all of it is deleted at once.',
          ],
        },
        {
          h: 'Who else is involved',
          p: [
            'Cloudflare carries traffic to our server and protects it from attacks, under its own privacy policy. Nothing else is shared with anyone.',
          ],
        },
        {
          h: 'Adults only',
          p: [
            'TASMAC Ledger is about liquor prices and sales and is meant for adults. The legal drinking age in Tamil Nadu is 21.',
          ],
        },
        {
          h: 'Changes and contact',
          p: [
            'If this policy changes, the date above changes with it.',
            <>For questions, open an issue at {a(`${REPO}/issues`, 'github.com/reclaimchennai/tasmac-ledger')}. Issues are public, so please do not post personal details there.</>,
          ],
        },
      ]}
    />
  );
}
