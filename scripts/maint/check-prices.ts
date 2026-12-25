// Compares the prices we show with the store's own pages, read now (robots.txt respected). Reads only, saves nothing.
// Shopify stores: every item against the public products.json. Other stores: a random sample of product pages.
// Usage: scripts/collect/probe.ts "sample:<store>[:<count>]" (workflow "Check prices on product pages").
import { politeGet } from '../collect/lib.ts';

const url = process.env.SUPABASE_URL ?? 'https://odznivoibbnqfhtaeltm.supabase.co';
const key = process.env.SUPABASE_ANON_KEY ?? 'sb_publishable_DBebie_qf3Ikp5EHHM5MYw_4kHtxt0L';
const SHOPIFY: Record<string, string> = {
  makani: 'https://makanifoods.com', blink: 'https://www.blink.com.kw', levelup: 'https://level-up.gg',
  mobile2000: 'https://mobile2000.com', telefonati: 'https://www.telefonati.com', astore: 'https://astorekw.com',
};
type Row = { id: number; url: string; external_id: string | null; qty: number; pack_count: number; products: { name_ar: string } | null; latest_prices: { price: number; was_price: number | null; observed_at: string }[] };
const SELECT = 'id,url,external_id,qty,pack_count,products(name_ar),latest_prices!inner(price,was_price,observed_at,in_stock)&latest_prices.in_stock=eq.true';

async function read(q: string, from: number, to: number): Promise<{ rows: Row[]; total: number }> {
  const res = await fetch(`${url}/rest/v1/listings?select=${SELECT}&${q}&order=id`, { headers: { apikey: key, range: `${from}-${to}`, prefer: 'count=exact' } });
  if (!res.ok) throw new Error(`listings ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return { rows: (await res.json()) as Row[], total: Number(res.headers.get('content-range')?.split('/')[1] ?? 0) };
}

const show = (r: Row, now: string) => `${r.latest_prices[0].price} | ${now} | ${r.latest_prices[0].observed_at.slice(0, 16)} | ${r.products?.name_ar} | ${r.url}`;

async function shopify(store: string) {
  const feed = new Map<string, { price: number; available: boolean }>();
  for (let page = 1; page <= 60; page++) {
    const body = await politeGet(`${SHOPIFY[store]}/products.json?limit=250&page=${page}`);
    const list = body ? (JSON.parse(body).products as { variants: { id: number; price: string; available?: boolean }[] }[]) : [];
    if (!list.length) break;
    for (const p of list) for (const v of p.variants) feed.set(`${store}:${v.id}`, { price: Number(v.price), available: v.available !== false });
  }
  const rows: Row[] = [];
  for (;;) {
    const { rows: r } = await read(`store_id=eq.${store}`, rows.length, rows.length + 999);
    rows.push(...r);
    if (r.length < 1000) break;
  }
  let same = 0, gone = 0, sold = 0; const diff: string[] = [];
  for (const r of rows) {
    const f = feed.get(r.external_id ?? '');
    if (!f) { gone++; if (gone <= 5) console.log('GONE |', show(r, '-')); continue; }
    if (!f.available) sold++;
    if (Math.abs(f.price - r.latest_prices[0].price) < 0.001) same++; else diff.push(show(r, String(f.price)));
  }
  diff.slice(0, 60).forEach((d) => console.log('DIFF |', d));
  console.log(`RESULT ${store}: shown ${rows.length}, same ${same}, different ${diff.length}, no longer in the store's list ${gone}, now sold out ${sold} (feed ${feed.size})`);
}

/** Every price a product page states for its own product: schema.org offers first, then price tags. */
function pagePrices(html: string): { prices: number[]; sold: boolean } {
  const prices: number[] = []; let sold = false;
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let data: unknown;
    try { data = JSON.parse(m[1]); } catch { continue; }
    const walk = (x: any) => {
      if (!x || typeof x !== 'object') return;
      if (Array.isArray(x)) return x.forEach(walk);
      if (/Offer/.test(String(x['@type'] ?? '')) || x.priceCurrency) {
        for (const p of [x.price, x.lowPrice]) if (Number(p) > 0) prices.push(Number(p));
        if (/OutOfStock|SoldOut/i.test(String(x.availability ?? ''))) sold = true;
      }
      Object.values(x).forEach(walk);
    };
    walk(data);
  }
  for (const m of html.matchAll(/(?:product:price:amount|og:price:amount|itemprop="price")[^>]*content="([^"]+)"/gi)) if (Number(m[1]) > 0) prices.push(Number(m[1]));
  if (!prices.length) for (const m of html.matchAll(/(?:KWD|KD|د\.ك\.?)\s*([0-9]+\.[0-9]{2,3})|([0-9]+\.[0-9]{2,3})\s*(?:KWD|KD|د\.ك)/g)) prices.push(Number(m[1] ?? m[2]));
  return { prices: [...new Set(prices)], sold };
}

async function pages(store: string, count: number) {
  const { total } = await read(`store_id=eq.${store}`, 0, 0);
  const rows = new Map<number, Row>();
  const step = 10;
  while (rows.size < Math.min(count, total)) {
    const from = total <= count ? rows.size : Math.floor(Math.random() * Math.max(1, total - step));
    const { rows: r } = await read(`store_id=eq.${store}`, from, from + (total <= count ? 999 : step - 1));
    if (!r.length) break;
    for (const x of r) rows.set(x.id, x);
  }
  let same = 0, diff = 0, none = 0, sold = 0;
  for (const r of rows.values()) {
    let html: string | null = null;
    try { html = await politeGet(encodeURI(decodeURI(r.url))); } catch (e) { console.log('stopped:', (e as Error).message); break; }
    const p = html ? pagePrices(html) : { prices: [], sold: false };
    if (!p.prices.length) { none++; if (none <= 8) console.log('NO PRICE |', show(r, html ? 'page has none' : 'no page')); continue; }
    if (p.sold) sold++;
    if (p.prices.some((x) => Math.abs(x - r.latest_prices[0].price) < 0.0011)) same++;
    else { diff++; console.log('DIFF |', show(r, p.prices.slice(0, 5).join(','))); }
  }
  console.log(`RESULT ${store}: ${total} in the store, sampled ${rows.size}, same ${same}, different ${diff}, page without a price ${none}, now sold out ${sold}`);
}

export async function checkPrices(arg: string) {
  const [, store, count] = arg.split(':');
  if (SHOPIFY[store]) await shopify(store); else await pages(store, Number(count ?? 100));
}
