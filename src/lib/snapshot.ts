// The home page's reads, saved from the live page after each collection and deploy (scripts/maint/home-snapshot.mjs),
// served by GitHub's CDN, which no deploy empties. Only the exact same read is answered from it; anything else,
// or any failure, goes to the database as before. Every price still carries its own update time (fixed rule 5).
const BASE = 'https://raw.githubusercontent.com/fawazini-rgb/awfarlak/images/snap/';
const MAX_AGE_MS = 12 * 3600_000;

let snap: Promise<Record<string, string> | null> | null = null;

function load(): Promise<Record<string, string> | null> {
  if (!snap) {
    // The home page, or a store page's first screen (?store=<id>, no department picked): saved per store.
    const loc = typeof window !== 'undefined' ? window.location : null;
    const q = new URLSearchParams(loc?.search ?? '');
    const store = q.get('store');
    const file = !loc || loc.pathname !== '/' || q.has('snapshot') ? null
      : store ? (q.get('dept') || q.get('group') || q.get('q') || !/^[a-z0-9-]+$/.test(store) ? null : `store-${store}.json`)
      : q.get('dept') || q.get('q') ? null : 'home.json';
    const SRC = BASE + file;
    snap = !file
      ? Promise.resolve(null)
      : Promise.race([
          fetch(SRC).then((r) => (r.ok ? r.json() : null)).then((j) => (j && Date.now() - Date.parse(j.at) < MAX_AGE_MS ? (j.reads as Record<string, string>) : null)),
          new Promise<null>((r) => setTimeout(() => r(null), 1500)),
        ]).catch(() => null);
  }
  return snap;
}

/** The saved answer for this exact same-site read (path + query), or null. */
export async function fromSnapshot(pathAndQuery: string): Promise<Response | null> {
  const reads = await load();
  const body = reads?.[pathAndQuery];
  return body == null ? null : new Response(body, { status: 200, headers: { 'content-type': 'application/json; charset=utf-8' } });
}
