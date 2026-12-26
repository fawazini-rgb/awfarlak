// Photos for products read from Instagram offer posts (Fawaz 2026-12-22: "crop the product from the offer picture").
// For every post whose products have no photo yet, Claude is shown the post's pictures plus the names of the products
// we read from it, and returns where each product is drawn (a box). The box is cut out, saved as a small JPEG in
// IG_CROP_DIR, and a map product id -> file is written; the workflow then publishes the files on the "images" branch
// and ig-images-save.ts puts the photo on the products (only where none is set). Official Graph API only.
import Anthropic from '@anthropic-ai/sdk';
import { jsonSchemaOutputFormat } from '@anthropic-ai/sdk/helpers/json-schema';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { MODEL } from './ai.ts';

const URL_ = process.env.SUPABASE_URL!, KEY = process.env.SUPABASE_ANON_KEY!;
const H = { apikey: KEY, authorization: `Bearer ${KEY}` };
const TOKEN = process.env.IG_TOKEN;
const GRAPH = `https://graph.facebook.com/${process.env.IG_GRAPH_VERSION || 'v27.0'}`;
const DIR = process.env.IG_CROP_DIR || '/tmp/igcrops';
const MAX_POSTS = Number(process.env.IG_IMG_MAX ?? 200);
const BASE = 'https://raw.githubusercontent.com/fawazini-rgb/awfarlak/images/ig/';

type Row = { external_id: string; product_id: number; products: { name_ar: string; image_url: string | null } | null };
type Media = { id: string; media_type: string; media_url?: string; thumbnail_url?: string; children?: { data: { media_type: string; media_url?: string; thumbnail_url?: string }[] } };

async function graph<T>(path: string): Promise<T> {
  const res = await fetch(`${GRAPH}/${path}${path.includes('?') ? '&' : '?'}access_token=${TOKEN}`);
  const body = (await res.json()) as T & { error?: { message: string } };
  if (!res.ok || body.error) throw new Error(body.error?.message ?? `HTTP ${res.status}`);
  return body;
}

const schema = {
  type: 'object', additionalProperties: false, required: ['items'],
  properties: { items: { type: 'array', items: {
    type: 'object', additionalProperties: false, required: ['i', 'img', 'x0', 'y0', 'x1', 'y1'],
    properties: { i: { type: 'integer' }, img: { type: 'integer' }, x0: { type: 'integer' }, y0: { type: 'integer' }, x1: { type: 'integer' }, y1: { type: 'integer' } },
  } } },
} as const;

async function main() {
  if (!TOKEN) return console.log('ig-images: no IG_TOKEN, skipped');
  mkdirSync(DIR, { recursive: true });
  // Products from Instagram posts that still have no photo, grouped by post.
  // The API gives at most 1,000 rows a call, so read in pages (one call saw only the first 1,000 products).
  const rows: Row[] = [];
  for (let from = 0; from < 50000; from += 1000) {
    const res = await fetch(`${URL_}/rest/v1/listings?select=external_id,product_id,products!inner(name_ar,image_url)&external_id=like.ig:*&products.image_url=is.null&order=id.desc`,
      { headers: { ...H, range: `${from}-${from + 999}` } });
    const page = res.ok ? ((await res.json()) as Row[]) : [];
    rows.push(...page);
    if (page.length < 1000) break;
  }
  const byPost = new Map<string, { id: number; name: string }[]>();
  for (const r of rows) {
    const post = r.external_id.split(':')[1];
    const list = byPost.get(post) ?? byPost.set(post, []).get(post)!;
    if (!list.some((x) => x.id === r.product_id)) list.push({ id: r.product_id, name: r.products!.name_ar });
  }
  console.log(`ig-images: ${rows.length} products without a photo in ${byPost.size} posts`);

  // Post pictures: Business Discovery lists each account's recent posts with their image links.
  const accounts = JSON.parse(readFileSync(new URL('./ig-accounts.json', import.meta.url), 'utf8')) as Record<string, string>;
  const me = process.env.IG_USER_ID ?? (await graph<{ data: { instagram_business_account?: { id: string } }[] }>('me/accounts?fields=instagram_business_account'))
    .data.find((p) => p.instagram_business_account)?.instagram_business_account?.id;
  const media = new Map<string, Media>();
  for (const username of Object.keys(accounts).filter((u) => !u.startsWith("_"))) { // "_note" is a comment
    try {
      // Up to 3 pages of 50 posts each, so posts further back than the latest 60 are found too.
      let after = '';
      for (let page = 0; page < 3; page++) {
        const fields = `media.limit(50)${after ? `.after(${after})` : ''}{id,media_type,media_url,thumbnail_url,children{media_type,media_url,thumbnail_url}}`;
        const r = await graph<{ business_discovery: { media?: { data: Media[]; paging?: { cursors?: { after?: string } } } } }>(`${me}?fields=business_discovery.username(${username}){${fields}}`);
        for (const m of r.business_discovery.media?.data ?? []) if (byPost.has(m.id)) media.set(m.id, m);
        after = r.business_discovery.media?.paging?.cursors?.after ?? '';
        if (!after || (r.business_discovery.media?.data.length ?? 0) < 50) break;
      }
    } catch (e) {
      console.log(`ig-images: @${username}: ${(e as Error).message}`);
    }
  }
  console.log(`ig-images: pictures found for ${media.size} of ${byPost.size} posts`);

  // Posts already tried twice are skipped: what Claude could not place then it will not place now, and each try costs.
  const tried = (await fetch(BASE + 'tried.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}))) as Record<string, number>;
  const client = new Anthropic();
  const map: [number, string][] = [];
  let posts = 0, inTok = 0, outTok = 0;
  for (const [post, items] of byPost) {
    const m = media.get(post);
    if (!m || posts >= MAX_POSTS || (tried[post] ?? 0) >= 2) continue;
    posts++;
    tried[post] = (tried[post] ?? 0) + 1;
    const urls = m.media_type === 'CAROUSEL_ALBUM'
      ? (m.children?.data ?? []).map((c) => (c.media_type === 'IMAGE' ? c.media_url : c.thumbnail_url)).filter((u): u is string => !!u)
      : m.media_type === 'VIDEO' ? (m.thumbnail_url ? [m.thumbnail_url] : []) : m.media_url ? [m.media_url] : [];
    const pics: { buf: Buffer; w: number; h: number }[] = [];
    for (const u of urls.slice(0, 10)) {
      const r = await fetch(u).catch(() => null);
      if (!r?.ok) continue;
      const raw = Buffer.from(await r.arrayBuffer());
      // Claude reads a JPEG of at most 1568 px; boxes come back on a 0-1000 scale of that picture.
      const buf = await sharp(raw).rotate().resize({ width: 1568, height: 1568, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer().catch(() => null);
      if (!buf) continue;
      const meta = await sharp(buf).metadata();
      pics.push({ buf, w: meta.width ?? 0, h: meta.height ?? 0 });
    }
    if (!pics.length) continue;
    try {
      const out = await client.messages.parse({
        model: MODEL, max_tokens: 4000,
        output_config: { effort: 'low', format: jsonSchemaOutputFormat(schema) },
        system: `You find products in a Kuwaiti shop's offer pictures. The pictures are numbered from 0 in the order given.
For each product name in the list, give the picture number (img) and a tight box around the product's own pack photo only
(not its price tag, not the text, not other products), as x0,y0 (top left) and x1,y1 (bottom right) on a 0-1000 scale of that
picture's width and height. If the product's own photo is not clearly in the pictures, or you are not sure which pack is it, give img -1.`,
        messages: [{ role: 'user', content: [
          ...pics.map((p) => ({ type: 'image' as const, source: { type: 'base64' as const, media_type: 'image/jpeg' as const, data: p.buf.toString('base64') } })),
          { type: 'text', text: items.map((x, k) => `${k}. ${x.name}`).join('\n') },
        ] }],
      });
      inTok += out.usage.input_tokens; outTok += out.usage.output_tokens;
      for (const b of out.parsed_output?.items ?? []) {
        const it = items[b.i], pic = pics[b.img];
        if (!it || !pic || b.img < 0) continue;
        const left = Math.max(0, Math.round((Math.min(b.x0, b.x1) / 1000) * pic.w)), top = Math.max(0, Math.round((Math.min(b.y0, b.y1) / 1000) * pic.h));
        const width = Math.min(pic.w - left, Math.round((Math.abs(b.x1 - b.x0) / 1000) * pic.w)), height = Math.min(pic.h - top, Math.round((Math.abs(b.y1 - b.y0) / 1000) * pic.h));
        // Too small or almost the whole picture: not a single product photo.
        if (width < 60 || height < 60 || width * height > 0.7 * pic.w * pic.h) continue;
        const file = `p${it.id}.jpg`;
        await sharp(pic.buf).extract({ left, top, width, height }).resize({ width: 400, height: 400, fit: 'inside', withoutEnlargement: true })
          .jpeg({ quality: 82 }).toFile(`${DIR}/${file}`);
        map.push([it.id, BASE + file]);
      }
    } catch (e) {
      console.log(`ig-images: post ${post}: ${(e as Error).message.slice(0, 200)}`);
    }
  }
  writeFileSync(`${DIR}/map.json`, JSON.stringify(map));
  writeFileSync(`${DIR}/tried.json`, JSON.stringify(tried));
  console.log(`ig-images: ${posts} posts read, ${map.length} photos cut (${inTok} in / ${outTok} out tokens, about $${((inTok * 0.1 + outTok * 0.5) / 1e6).toFixed(2)})`);
}

main().catch((e) => { console.error(e); process.exit(1); });
