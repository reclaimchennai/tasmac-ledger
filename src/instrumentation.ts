/**
 * Server start-up hook (Next.js instrumentation).
 *
 * Keeps the /db dashboard's statewide figures warm. They take a few seconds to
 * aggregate and are cached until the analysis window moves on (once per
 * trading day, at 11:00), so without this the first reader after every
 * restart, and every morning, waits for them. Checking every ten minutes is a
 * cache lookup when nothing has moved. The work is in instrumentation-node.ts.
 */
export async function register() {
  // This exact shape lets the bundler drop the import from the edge build (the
  // middleware runs on the edge runtime, and the database driver cannot).
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./instrumentation-node');
  }
}
