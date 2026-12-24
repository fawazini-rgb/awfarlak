// Speed (fixed rule 4): catalogue reads go through Vercel's CDN instead of straight to Supabase in London.
// The same query from the same page gives the same URL, so after the first visit it is answered from the
// nearest Vercel edge in tens of milliseconds; stale-while-revalidate refreshes it in the background.
// Only public catalogue tables, only reads, always with the public anon key: nothing private passes here.
export const config = { runtime: 'edge' };

const PUBLIC = new Set([
  'products', 'listings', 'latest_prices', 'listing_avg30', 'product_cards_fast', 'product_compare_fast', 'store_cards_fast',
  'product_rating_summary', 'stores', 'store_counts_fast', 'dialect_terms', 'gpt_categories',
]);

export default async function handler(request: Request): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('method', { status: 405 });
  const url = new URL(request.url);
  const table = url.searchParams.get('t') ?? '';
  if (!PUBLIC.has(table)) return new Response('table', { status: 404 });
  const base = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!base || !key) return new Response('config', { status: 500 });
  const q = new URLSearchParams(url.search);
  q.delete('t');
  const headers: Record<string, string> = { apikey: key, authorization: `Bearer ${key}`, accept: request.headers.get('accept') ?? 'application/json' };
  const prefer = request.headers.get('prefer');
  if (prefer && /^count=(exact|planned|estimated)$/.test(prefer)) headers.prefer = prefer;
  const range = request.headers.get('range');
  if (range) headers.range = range;
  const up = await fetch(`${base}/rest/v1/${table}?${q}`, { method: request.method, headers });
  const out = new Headers({ 'content-type': up.headers.get('content-type') ?? 'application/json' });
  const cr = up.headers.get('content-range');
  if (cr) out.set('content-range', cr);
  // Prices change a few times a day; every price carries its own update time on the page (fixed rule 5).
  // Vary on the headers that change the answer, so a count request never gets a plain list back.
  out.set('vary', 'prefer, range, accept');
  out.set('cache-control', up.ok ? 'public, max-age=0, s-maxage=1800, stale-while-revalidate=86400' : 'no-store');
  return new Response(request.method === 'HEAD' ? null : up.body, { status: up.status, headers: out });
}
