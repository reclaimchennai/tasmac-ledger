import 'server-only';
import { areas, type AreaRow } from './queries';

/**
 * "TASMAC near <area>" pages, one per taluk with a trading shop (about 310).
 *
 * In Chennai the taluks are the neighbourhoods people search by (Velachery,
 * Mylapore, Guindy); elsewhere they are the towns. The address is a readable
 * slug of the English name (/near/velachery). Two taluks in Tiruvannamalai are
 * both called Vembakkam, so a name used more than once takes its id as well
 * (/near/vembakkam-286).
 */

export interface Area extends AreaRow { slug: string }

const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

let built: { src: AreaRow[]; list: Area[]; bySlug: Map<string, Area>; byId: Map<number, Area> } | null = null;

function index() {
  const src = areas();
  if (built && built.src === src) return built;
  const seen = new Map<string, number>();
  for (const a of src) seen.set(slugify(a.taluk), (seen.get(slugify(a.taluk)) ?? 0) + 1);
  const list = src.map((a) => {
    const base = slugify(a.taluk) || String(a.taluk_id);
    return { ...a, slug: (seen.get(base) ?? 0) > 1 ? `${base}-${a.taluk_id}` : base };
  });
  built = { src, list, bySlug: new Map(list.map((a) => [a.slug, a])), byId: new Map(list.map((a) => [a.taluk_id, a])) };
  return built;
}

export const allAreas = (): Area[] => index().list;
export const areaBySlug = (slug: string): Area | undefined => index().bySlug.get(slug.toLowerCase());
export const areaByTaluk = (talukId: number | null | undefined): Area | undefined =>
  talukId == null ? undefined : index().byId.get(talukId);
export const areaPath = (a: { slug: string }) => `/near/${a.slug}`;

/** Straight-line distance in km. */
export function km(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const r = (x: number) => (x * Math.PI) / 180;
  const h = Math.sin(r(bLat - aLat) / 2) ** 2 + Math.cos(r(aLat)) * Math.cos(r(bLat)) * Math.sin(r(bLon - aLon) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

/** The areas whose shops sit closest to this one's, nearest first. */
export function nearestAreas(a: Area, limit = 8): (Area & { km: number })[] {
  if (a.lat == null || a.lon == null) return [];
  return allAreas()
    .filter((b) => b.taluk_id !== a.taluk_id && b.lat != null && b.lon != null)
    .map((b) => ({ ...b, km: km(a.lat!, a.lon!, b.lat!, b.lon!) }))
    .sort((x, y) => x.km - y.km)
    .slice(0, limit);
}
