/**
 * Prints each store's own logo as base64 lines ("LOGO|<store>|<type>|<data>"), for saving into
 * assets/stores. Web stores: the icon their own site declares (robots.txt respected).
 * Instagram stores: the profile picture, through the official Graph API.
 */
import { readFileSync } from 'node:fs';
import { politeGet, USER_AGENT } from './lib.ts';

const WEB: Record<string, string> = Object.fromEntries(Object.entries({
  ramez: 'https://ramezshopping.com/',
  grand: 'https://kw.grandhyper.com/kw/ar',
  oncost: 'https://www.oncost.com/',
  gulfmart: 'https://www.gulfmartkuwait.com/',
  mumzworld: 'https://www.mumzworld.com/kw-ar',
  lilbaby: 'https://lil-baby.com/ar',
  blink: 'https://www.blink.com.kw/ar',
  abyat: 'https://www.abyat.com/kw/ar',
  xcite: 'https://www.xcite.com/ar-KW',
  best: 'https://best.com.kw/ar',
  levelup: 'https://level-up.gg/ar',
  mobile2000: 'https://mobile2000.com/',
  telefonati: 'https://www.telefonati.com/',
  astore: 'https://astorekw.com/',
}).filter(([k]) => !process.env.ONLY || process.env.ONLY.split(',').includes(k)));
const OLD: Record<string, string> = {
  cityhyper: 'https://www.cityhyper.com/ar/',
  maqadhe: 'https://maqadhe.com/',
  drops: 'https://drops.me/',
  sheeel: 'https://www.sheeel.com/',
  makani: 'https://makanifoods.com/',
  ananinja: 'https://ananinja.com/kw',
};
const GRAPH = `https://graph.facebook.com/${process.env.IG_GRAPH_VERSION || 'v27.0'}`;
const TOKEN = process.env.IG_TOKEN ?? '';

async function image(url: string): Promise<{ type: string; data: string } | null> {
  const res = await fetch(url, { headers: { 'user-agent': USER_AGENT } });
  if (!res.ok) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 200 || buf.length > 400_000) return null;
  return { type: res.headers.get('content-type') ?? '', data: buf.toString('base64') };
}

function iconLinks(html: string, base: string): string[] {
  const out: { url: string; score: number }[] = [];
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = m[0];
    const rel = tag.match(/rel=["']([^"']+)["']/i)?.[1]?.toLowerCase() ?? '';
    const href = tag.match(/href=["']([^"']+)["']/i)?.[1];
    if (!href || !/icon/.test(rel)) continue;
    const size = Number(tag.match(/sizes=["'](\d+)/i)?.[1] ?? (rel.includes('apple') ? 180 : 32));
    out.push({ url: new URL(href.replace(/&amp;/g, '&'), base).href, score: (rel.includes('apple') ? 1000 : 0) + Math.min(size, 512) - (/\.svg/i.test(href) ? 500 : 0) });
  }
  const origin = new URL(base).origin;
  out.push({ url: `${origin}/apple-touch-icon.png`, score: 1 }, { url: `${origin}/favicon.ico`, score: 0 });
  return out.sort((a, b) => b.score - a.score).map((x) => x.url);
}

for (const [store, url] of Object.entries(WEB)) {
  try {
    const html = await politeGet(url);
    if (!html) { console.log(`skip ${store}: robots or fetch failed`); continue; }
    const og = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)/i)?.[1];
    const ld = html.match(/"logo"\s*:\s*(?:\{[^}]*"url"\s*:\s*)?"([^"]+)"/)?.[1];
    console.log(`candidates ${store}: ${iconLinks(html, url).join(' ')} og=${og ?? '-'} ld=${ld ?? '-'}`);
    for (const extra of [ld, og]) {
      if (!extra) continue;
      const img = await image(new URL(extra.replace(/\\\//g, '/'), url).href);
      if (img) console.log(`BIG|${store}|${img.type}|${extra}|${img.data}`);
    }
    let done = false;
    for (const u of iconLinks(html, url).map((x) => x.replace(/([?&])width=\d+/, '$1width=512').replace(/([?&])height=\d+/, '$1height=512'))) {
      const img = await image(u);
      if (img) { console.log(`LOGO|${store}|${img.type}|${u}|${img.data}`); done = true; break; }
    }
    if (!done) console.log(`skip ${store}: no icon`);
  } catch (e) {
    console.log(`skip ${store}: ${(e as Error).message}`);
  }
}

if (TOKEN) {
  const me = (await (await fetch(`${GRAPH}/me/accounts?fields=instagram_business_account&access_token=${TOKEN}`)).json()) as { data: { instagram_business_account?: { id: string } }[] };
  console.log('ig accounts:', JSON.stringify(me).slice(0, 300));
  const id = process.env.IG_USER_ID || me.data?.find((p) => p.instagram_business_account)?.instagram_business_account?.id;
  const accounts = JSON.parse(readFileSync(new URL('./ig-accounts.json', import.meta.url), 'utf8')) as Record<string, string>;
  for (const [user, store] of Object.entries(accounts)) {
    if (user.startsWith('_') || !id) continue;
    const r = (await (await fetch(`${GRAPH}/${id}?fields=business_discovery.username(${user}){profile_picture_url}&access_token=${TOKEN}`)).json()) as { business_discovery?: { profile_picture_url?: string } };
    const pic = r.business_discovery?.profile_picture_url;
    if (!pic) console.log(`ig ${user}:`, JSON.stringify(r).slice(0, 200));
    const img = pic ? await image(pic) : null;
    console.log(img ? `LOGO|${store}|${img.type}|instagram:${user}|${img.data}` : `skip ${store}: no instagram picture`);
  }
}
