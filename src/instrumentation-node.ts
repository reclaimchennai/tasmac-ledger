import { dashboard } from './lib/dashboard';
import { byCategory, districts, eliteList, eliteShops, topByPresence, topMovers, totals, valueSeries } from './lib/queries';

/**
 * Node-only half of src/instrumentation.ts. Keeps the /db statewide figures and
 * the homepage's per-sweep queries warm, so no reader (and no agent fetching
 * several URLs at once) waits on them after a sweep. The arguments match the
 * homepage's own calls exactly, because the per-sweep memo keys on them.
 */
const warm = () => {
  try {
    dashboard(null);
  } catch (e) {
    console.error('dashboard warm-up failed:', e instanceof Error ? e.message : e);
  }
};
const warmHome = () => {
  try {
    totals(undefined);
    byCategory(undefined);
    topMovers(14, undefined, undefined);
    topByPresence(14, undefined);
    valueSeries(80, undefined);
    districts();
    eliteList();
    eliteShops();
  } catch (e) {
    console.error('home warm-up failed:', e instanceof Error ? e.message : e);
  }
};
setTimeout(() => (warmHome(), warm()), 2_000);
setInterval(warm, 10 * 60_000).unref();
setInterval(warmHome, 60_000).unref();
