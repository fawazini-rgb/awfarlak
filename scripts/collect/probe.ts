// Reads the current price on public product pages (robots.txt respected), for checking a source by hand.
// Usage: node --experimental-strip-types scripts/collect/probe.ts "<url> <url> ..."
import { decodeEntities, politeGet } from './lib.ts';
import { checkPrices } from '../maint/check-prices.ts';

function jsonLdOffers(html: string): string[] {
  const out: string[] = [];
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let data: unknown;
    try { data = JSON.parse(m[1]); } catch { continue; }
    const walk = (x: any) => {
      if (!x || typeof x !== 'object') return;
      if (Array.isArray(x)) return x.forEach(walk);
      const t = [].concat(x['@type'] ?? []).join(',');
      if (/Product/.test(t)) {
        const offers = [].concat(x.offers ?? []).flatMap((o: any) => (o?.offers ? [].concat(o.offers) : [o]));
        for (const o of offers as any[]) out.push(`LD | ${x.name} | ${o?.name ?? ''} | ${o?.price ?? o?.lowPrice ?? '?'}${o?.highPrice ? '-' + o.highPrice : ''} ${o?.priceCurrency ?? ''} | ${String(o?.availability ?? '').replace(/.*\//, '')}`);
      }
      Object.values(x).forEach(walk);
    };
    walk(data);
  }
  return out;
}

async function probe(url: string) {
  console.log(`\n=== ${url}`);
  try {
    const u = new URL(url);
    if (/\/collections\/[^/]+$/.test(u.pathname)) {
      const js = await politeGet(url.replace(/\/?$/, '/products.json?limit=250'));
      try {
        for (const p of JSON.parse(js ?? '').products) for (const v of p.variants) console.log(`SHOPIFY | ${p.title} | ${v.title} | ${v.price} | was ${v.compare_at_price ?? '-'} | /products/${p.handle}`);
        return;
      } catch { /* not Shopify */ }
    }
    if (/\/products\/[^/]+$/.test(u.pathname)) {
      const js = await politeGet(url.replace(/\/?$/, '.json'));
      if (js) {
        try {
          const p = JSON.parse(js).product;
          for (const v of p.variants) console.log(`SHOPIFY | ${p.title} | ${v.title} | ${v.price} | was ${v.compare_at_price ?? '-'} | grams ${v.grams ?? '-'} | available ${v.available ?? '-'}`);
          console.log('about:', decodeEntities(String(p.body_html ?? '').replace(/<[^>]+>/g, ' ')).slice(0, 1500));
          return;
        } catch { /* not Shopify */ }
      }
    }
    if (/robots\.txt$|\.xml$|\/sitemaps?\//.test(u.pathname)) {
      const txt = await politeGet(url);
      if (!txt) return console.log('no file');
      const locs = [...txt.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
      if (locs.length) return console.log(`${locs.length} <loc>:`, locs.slice(0, 8).join(' '), '...', locs.slice(-3).join(' '));
      console.log(txt.slice(0, 1500));
      // Which bots are named, and whether AI agents or the product feed are shut out.
      return console.log('agents:', [...txt.matchAll(/^user-agent:\s*(.+)$/gim)].map((m) => m[1].trim()).join(', '));
    }
    const html = await politeGet(url);
    if (!html) return console.log('no page (robots or error)');
    const title = decodeEntities(html.match(/<title[^>]*>([^<]*)/i)?.[1] ?? '');
    console.log('title:', title);
    if (process.env.PROBE_RAW) for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) console.log('RAW LD:', m[1].slice(0, 2500));
    if (process.env.PROBE_RAW) {
      // Sizes written on the page (for stores whose product names carry none, like Drops).
      const txt = decodeEntities(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' '));
      const sizes = [...txt.matchAll(/[^ ]{0,20}\s?\d+(?:[.,]\d+)?\s?(?:جم|غم|غرام|كجم|كغ|مل|لتر|g|kg|ml|l)\b[^ ]{0,20}/gi)].map((m) => m[0].trim());
      console.log('sizes in page text:', [...new Set(sizes)].slice(0, 15).join(' | ') || 'none');
      const keys = [...html.matchAll(/"(weight|size|net_?weight|volume|unit_?of_?measure|uom|pack_?size|content)"\s*:\s*("[^"]{0,40}"|[\d.]+)/gi)].map((m) => `${m[1]}=${m[2]}`);
      console.log('size fields in page data:', [...new Set(keys)].slice(0, 20).join(' | ') || 'none');
    }
    const ld = jsonLdOffers(html);
    ld.forEach((l) => console.log(l));
    const meta = [...html.matchAll(/(?:product:price:amount|og:price:amount|itemprop="price")[^>]*content="([^"]+)"/gi)].map((m) => m[1]);
    if (meta.length) console.log('meta price:', meta.slice(0, 5).join(', '));
    if (!ld.length && !meta.length) {
      const prices = [...html.matchAll(/(?:KWD|KD|د\.ك)\s*([0-9]+\.[0-9]{2,3})|([0-9]+\.[0-9]{2,3})\s*(?:KWD|KD|د\.ك)/g)].map((m) => m[1] ?? m[2]);
      console.log('prices in text:', [...new Set(prices)].slice(0, 20).join(', ') || 'none (page may load prices with JavaScript)');
      const links = [...html.matchAll(/href="([^"]*(?:mince|minced|مفروم)[^"]*)"/gi)].map((m) => m[1]);
      if (links.length) console.log('mince links:', [...new Set(links)].slice(0, 15).join(' '));
    }
  } catch (e) {
    console.log('error:', (e as Error).message);
  }
}

for (const url of (process.argv[2] ?? '').split(/\s+/).filter(Boolean)) await (url.startsWith('sample:') ? checkPrices(url) : probe(url));
