// Store offer posts on Instagram, read the official way: Instagram Graph API "Business Discovery".
// Needs GitHub secret IG_TOKEN (Meta system user token of the awfrlkom business account).
// Each new post (photo, carousel or reel: frames + speech) goes to Claude once; a post is "done" once a listing carries "ig:<media id>:<n>".
// Accounts to read: scripts/collect/ig-accounts.json (Instagram username -> store id).
import Anthropic from '@anthropic-ai/sdk';
import { jsonSchemaOutputFormat } from '@anthropic-ai/sdk/helpers/json-schema';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mapCategory, matchKey, type Item } from './lib.ts';
import { MODEL } from './ai.ts';
import { schema, SYSTEM, toSize, type Store } from './uploads.ts';

const URL_ = process.env.SUPABASE_URL!;
const KEY = process.env.SUPABASE_ANON_KEY!;
const H = { apikey: KEY, authorization: `Bearer ${KEY}` };
const TOKEN = process.env.IG_TOKEN;
const GRAPH = `https://graph.facebook.com/${process.env.IG_GRAPH_VERSION || 'v27.0'}`;
const MAX_POSTS = Number(process.env.IG_MAX ?? 40); // posts sent to Claude per run, all accounts together
const PER_ACCOUNT = Number(process.env.IG_PER_ACCOUNT ?? 10); // latest posts looked at per account
const MAX_AGE_DAYS = Number(process.env.IG_MAX_AGE_DAYS ?? 14); // older offers are probably over

type Media = {
  id: string; caption?: string; media_type: string; media_url?: string; thumbnail_url?: string; permalink: string; timestamp: string;
  children?: { data: { media_type: string; media_url?: string; thumbnail_url?: string }[] };
};

async function graph<T>(path: string): Promise<T> {
  const res = await fetch(`${GRAPH}/${path}${path.includes('?') ? '&' : '?'}access_token=${TOKEN}`);
  const body = (await res.json()) as T & { error?: { message: string } };
  if (!res.ok || body.error) throw new Error(body.error?.message ?? `HTTP ${res.status}`);
  return body;
}

/** Our own Instagram professional account id (the one linked to the أوفر لكم page). */
async function ownIgId(): Promise<string | null> {
  if (process.env.IG_USER_ID) return process.env.IG_USER_ID;
  const r = await graph<{ data: { instagram_business_account?: { id: string } }[] }>('me/accounts?fields=instagram_business_account');
  return r.data.find((p) => p.instagram_business_account)?.instagram_business_account?.id ?? null;
}

// Posts already read, even those that gave no product (kept between runs by the workflow cache).
const SEEN_FILE = process.env.IG_SEEN_FILE || '/tmp/ig-seen.json';
async function doneMedia(): Promise<Set<string>> {
  const res = await fetch(`${URL_}/rest/v1/listings?select=external_id&external_id=like.ig:*&limit=50000`, { headers: H });
  const rows = res.ok ? ((await res.json()) as { external_id: string }[]) : [];
  const seen = existsSync(SEEN_FILE) ? (JSON.parse(readFileSync(SEEN_FILE, 'utf8')) as string[]) : [];
  return new Set([...seen, ...rows.map((r) => r.external_id.split(':')[1])]);
}
const saveSeen = (done: Set<string>) => writeFileSync(SEEN_FILE, JSON.stringify([...done].slice(-5000)));

async function image(url: string): Promise<Anthropic.ImageBlockParam | null> {
  const res = await fetch(url);
  if (!res.ok) return null;
  const type = (res.headers.get('content-type') ?? 'image/jpeg').split(';')[0];
  if (!/^image\/(jpeg|png|webp|gif)$/.test(type)) return null;
  return { type: 'image', source: { type: 'base64', media_type: type as 'image/jpeg', data: Buffer.from(await res.arrayBuffer()).toString('base64') } };
}

/** Read new offer posts from the listed store accounts; returns items grouped by store id. */
/**
 * A reel (Fawaz 2026-12-23: staff say the product and its price aloud, and show it): a few still frames from the
 * video, plus the speech as text (scripts/collect/transcribe.py, open model on the runner). Needs ffmpeg; without
 * it, or if anything fails, the reel is read from its cover picture and caption as before.
 */
async function readVideo(url: string): Promise<{ frames: Anthropic.ImageBlockParam[]; speech: string }> {
  const none = { frames: [], speech: '' };
  if (spawnSync('ffmpeg', ['-version']).status !== 0) { console.log('instagram: no ffmpeg, reels read from cover and caption'); return none; }
  const dir = mkdtempSync(join(tmpdir(), 'reel-'));
  try {
    const res = await fetch(url);
    if (!res.ok) { console.log(`instagram: video download ${res.status}`); return none; }
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 150 * 1024 * 1024) return none;
    const video = join(dir, 'v.mp4');
    writeFileSync(video, buf);
    const len = Number(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', video], { encoding: 'utf8' }).stdout) || 30;
    // One frame every few seconds, at most 8, small enough for prices on screen to stay readable.
    const every = Math.max(2, len / 8);
    spawnSync('ffmpeg', ['-v', 'error', '-i', video, '-vf', `fps=1/${every.toFixed(2)},scale=768:-2`, '-frames:v', '8', '-q:v', '4', join(dir, 'f%02d.jpg')]);
    const frames = readdirSync(dir).filter((f) => f.endsWith('.jpg')).sort().map((f) => ({
      type: 'image' as const, source: { type: 'base64' as const, media_type: 'image/jpeg' as const, data: readFileSync(join(dir, f)).toString('base64') },
    }));
    let speech = '';
    if (spawnSync('ffmpeg', ['-v', 'error', '-i', video, '-vn', '-ac', '1', '-ar', '16000', join(dir, 'a.wav')]).status === 0) {
      const t = spawnSync('python3', [join(import.meta.dirname, 'transcribe.py'), join(dir, 'a.wav')], { encoding: 'utf8', timeout: 180_000 });
      speech = (t.stdout ?? '').trim();
      if (!speech && t.stderr) console.log(`instagram: speech not read: ${t.stderr.trim().split('\n').slice(-2).join(' | ').slice(0, 200)}`);
    }
    return { frames, speech };
  } catch (e) {
    console.log(`instagram: video not read: ${(e as Error).message.slice(0, 120)}`);
    return none;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export async function collectInstagram(): Promise<Record<string, Item[]>> {
  const out: Record<string, Item[]> = {};
  if (!TOKEN || !process.env.ANTHROPIC_API_KEY || !URL_) { console.log('instagram: IG_TOKEN or ANTHROPIC_API_KEY missing, skipped'); return out; }
  const accounts = JSON.parse(readFileSync(new URL('./ig-accounts.json', import.meta.url), 'utf8')) as Record<string, string>;
  const me = await ownIgId();
  if (!me) { console.log('instagram: no Instagram account linked to the token\'s page'); return out; }
  const stores = (await (await fetch(`${URL_}/rest/v1/stores?select=id,name_ar,name_en`, { headers: H })).json()) as Store[];
  const ids = stores.map((s) => s.id);
  const storeList = stores.map((s) => `${s.id} = ${s.name_ar} / ${s.name_en}`).join('\n');
  const done = await doneMedia();
  const client = new Anthropic();
  const since = Date.now() - MAX_AGE_DAYS * 86_400_000;
  let budget = MAX_POSTS;

  // Random order, so the per-run post limit is shared fairly between accounts.
  const order = Object.entries(accounts).filter(([u]) => !u.startsWith('_')).sort(() => Math.random() - 0.5);
  for (const [username, store] of order) {
    if (process.env.IG_ONLY && !process.env.IG_ONLY.split(/[ ,]+/).includes(username)) continue;
    if (!ids.includes(store)) { console.log(`instagram: @${username}: unknown store id ${store}`); continue; }
    let media: Media[];
    try {
      const fields = `media.limit(${PER_ACCOUNT}){id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,children{media_type,media_url,thumbnail_url}}`;
      const r = await graph<{ business_discovery: { media?: { data: Media[] } } }>(
        `${me}?fields=business_discovery.username(${encodeURIComponent(username)}){${fields}}`);
      media = r.business_discovery.media?.data ?? [];
    } catch (e) {
      console.log(`instagram: @${username}: ${(e as Error).message}`);
      if (/#10\)/.test((e as Error).message)) {
        const p = await graph<{ data: { permission: string; status: string }[] }>('me/permissions').catch(() => ({ data: [] }));
        console.log('instagram: token permissions:', p.data.map((x) => `${x.permission}=${x.status}`).join(', ') || '(none listed)',
          '| business discovery needs instagram_basic, instagram_manage_insights, pages_read_engagement, pages_show_list');
        return out;
      }
      continue;
    }
    // Reels/videos: their cover picture plus the caption usually carry the offer.
    // IG_REREAD_VIDEOS=1 (a manual run) reads recent reels again, e.g. after reel reading improved.
    const fresh = media.filter((m) => (!done.has(m.id) || (process.env.IG_REREAD_VIDEOS === '1' && m.media_type === 'VIDEO')) && Date.parse(m.timestamp) >= since);
    const newest = media[0]?.timestamp?.slice(0, 10) ?? '-';
    console.log(`instagram: @${username}: ${media.length} posts seen (newest ${newest}), ${fresh.length} new within ${MAX_AGE_DAYS} days`);
    for (const m of fresh) {
      if (budget-- <= 0) { console.log('instagram: post limit for this run reached'); saveSeen(done); return out; }
      done.add(m.id);
      const urls = m.media_type === 'CAROUSEL_ALBUM'
        ? (m.children?.data ?? []).map((c) => (c.media_type === 'IMAGE' ? c.media_url : c.thumbnail_url)).filter((u): u is string => !!u)
        : m.media_type === 'VIDEO' ? (m.thumbnail_url ? [m.thumbnail_url] : [])
        : m.media_url ? [m.media_url] : [];
      const blocks = (await Promise.all(urls.slice(0, 10).map(image))).filter((b): b is Anthropic.ImageBlockParam => !!b);
      const reel = m.media_type === 'VIDEO' && m.media_url ? await readVideo(m.media_url) : { frames: [], speech: '' };
      blocks.push(...reel.frames);
      if (reel.frames.length || reel.speech) console.log(`instagram: ${m.permalink}: video read (${reel.frames.length} frames, ${reel.speech.length} chars of speech)`);
      if (!blocks.length && !m.caption && !reel.speech) continue;
      try {
        const res = await client.messages.parse({
          model: MODEL,
          max_tokens: 16000,
          output_config: { effort: 'low', format: jsonSchemaOutputFormat(schema(ids)) },
          system: SYSTEM + '\nThe input is an Instagram post from the store: its images (for a video: frames from it) plus the caption, and for a video what is said in it (machine transcript, Kuwaiti Arabic, may have mistakes). Use prices from any of them; a price said aloud counts only when the product it belongs to is clear. Ignore posts that are not price offers (return no items).',
          messages: [{ role: 'user', content: [...blocks, { type: 'text', text: `Stores:\n${storeList}\nThis post is from store ${store}, posted ${m.timestamp.slice(0, 10)}.\nCaption:\n${(m.caption ?? '').slice(0, 3000)}${reel.speech ? `\nSaid in the video:\n${reel.speech}` : ''}` }] }],
        });
        const r = res.parsed_output;
        if (!r) { console.log(`instagram: ${m.permalink}: no answer (${res.stop_reason})`); continue; }
        let until = /^\d{4}-\d{2}-\d{2}$/.test(r.valid_until) ? r.valid_until : null;
        // An end date before the post itself is a misread (often the year): ignore it.
        if (until && until < m.timestamp.slice(0, 10)) until = null;
        if (until && until < new Date().toISOString().slice(0, 10)) { console.log(`instagram: ${m.permalink}: offer ended ${until}, skipped`); continue; }
        // Start day only when the post states it, and never after the end day (Fawaz 2026-12-26: show start, end, days left).
        const posted = m.timestamp.slice(0, 10);
        let from = /^\d{4}-\d{2}-\d{2}$/.test(r.valid_from) ? r.valid_from : null;
        if (from && ((until && from > until) || from < new Date(Date.parse(posted) - 30 * 864e5).toISOString().slice(0, 10))) from = null;
        let n = 0;
        for (const x of r.items) {
          if (!x.name.trim() || x.scope === 'other' || !(x.price > 0)) continue;
          const s = toSize(x.size, x.unit);
          const pack = x.pack_count > 0 ? x.pack_count : 1;
          (out[store] ??= []).push({
            name: x.name.trim().slice(0, 160), url: m.permalink, price: x.price,
            old_price: x.old_price > x.price ? x.old_price : null, qty: s.qty, pack_count: pack, unit: s.unit,
            category: mapCategory(x.name), image: null, in_stock: true, external_id: `ig:${m.id}:${n++}`,
            match_key: matchKey(x.name, { qty: s.qty, pack, unit: s.unit }), valid_until: until,
            valid_from: from, posted_on: posted,
          } as Item);
        }
        console.log(`instagram: ${m.permalink} → ${store}: ${n} products`);
      } catch (e) {
        console.error(`instagram: ${m.permalink} failed:`, (e as Error).message);
      }
    }
  }
  saveSeen(done);
  return out;
}
