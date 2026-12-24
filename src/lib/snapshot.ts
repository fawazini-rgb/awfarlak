// The home page's reads, saved from the live page after each collection and deploy (scripts/maint/home-snapshot.mjs),
// served by GitHub's CDN, which no deploy empties. Only the exact same read is answered from it; anything else,
// or any failure, goes to the database as before. Every price still carries its own update time (fixed rule 5).
const BASE = 'https://raw.githubusercontent.com/fawazini-rgb/awfarlak/images/snap/';
const MAX_AGE_MS = 12 * 3600_000;

const files = new Map<string, Promise<Record<string, string> | null>>();
const off = () => typeof window === 'undefined' || !window.location || new URLSearchParams(window.location.search).has('snapshot');

function load(file: string): Promise<Record<string, string> | null> {
  let p = files.get(file);
  if (!p) {
    p = Promise.race([
      fetch(BASE + file).then((r) => (r.ok ? r.json() : null)).then((j) => (j && Date.now() - Date.parse(j.at) < MAX_AGE_MS ? (j.reads as Record<string, string>) : null)),
      new Promise<null>((r) => setTimeout(() => r(null), 1500)),
    ]).catch(() => null);
    files.set(file, p);
  }
  return p;
}

/** The page the visitor landed on: the home page, or a store page's first screen (?store=<id>, no department picked). */
let landing: string | null | undefined;
function landingFile(): string | null {
  if (landing !== undefined) return landing;
  if (off() || window.location.pathname !== '/') return (landing = null);
  const q = new URLSearchParams(window.location.search);
  const store = q.get('store');
  return (landing = store ? (q.get('dept') || q.get('group') || q.get('q') || !/^[a-z0-9-]+$/.test(store) ? null : `store-${store}.json`)
    : q.get('dept') || q.get('q') ? null : 'home.json');
}

/** A department is opening (from a link or the menu): its first screen is saved too, so it need not wait on the database. */
export function openDeptSnapshot(id: string): void {
  if (!off() && /^[a-z0-9-]+$/.test(id)) void load(`dept-${id}.json`);
}

/** The saved answer for this exact same-site read (path + query), or null. */
export async function fromSnapshot(pathAndQuery: string): Promise<Response | null> {
  const first = landingFile();
  if (first) void load(first);
  const body = (await Promise.all(files.values())).map((reads) => reads?.[pathAndQuery]).find((x) => x != null);
  return body == null ? null : new Response(body, { status: 200, headers: { 'content-type': 'application/json; charset=utf-8' } });
}
